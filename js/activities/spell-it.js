// Spell It — רואים תמונה ומרכיבים את המילה מאותיות מעורבבות (לחיצה על האות הבאה).
import { el, icons } from '../ui.js';
import { fx } from '../fx/index.js';
import { runQuiz, shuffle, picture } from './kit.js';
import { play as playWordMatch } from './word-match.js';

// מילים שאפשר לאיית: אותיות בלבד ובאורך סביר. השאר מתורגלות ב-Word Match.
const spellable = (it) => /^[a-z]{2,8}$/i.test(it.en);

export function play({ host, ctx, items }) {
  const ok = items.filter(spellable);
  if (ok.length < 2) return playWordMatch({ host, ctx, items });
  return runQuiz({ host, ctx, items: ok, ask, min: 4, max: 6 });
}

async function ask({ stage, item, ctx, verdict, t0 }) {
  const word = item.en.toLowerCase();
  const letters = [...word];
  let order = shuffle(letters.map((_, i) => i), ctx.rng);
  for (let tries = 0; tries < 6 && order.every((v, i) => v === i) && letters.length > 1; tries++) order = shuffle(order, ctx.rng);

  const slots = letters.map(() => el('div', { class: 'slot' }));
  const tiles = order.map((i) => el('button', { class: 'tile-btn', type: 'button' }, letters[i]));
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Spell It'),
    el('h2', { class: 'h2' }, 'איית את המילה'),
    el('div', { class: 'pic-card', style: { minHeight: '170px', flexDirection: 'column', gap: '8px' } },
      item.img && el('img', { src: item.img, alt: '', width: 110, height: 110 }),
      el('div', { class: 'muted', style: { fontWeight: 600, fontSize: item.img ? '20px' : '34px' } }, item.he)),
    el('button', { class: 'speak-btn', type: 'button', 'aria-label': 'השמע', onclick: () => ctx.speak(item.en), html: icons.speaker(34) }),
    el('div', { class: 'slots' }, slots),
    el('div', { class: 'tiles' }, tiles),
  );

  let pos = 0;
  let mistakes = 0;
  await new Promise((resolve) => {
    tiles.forEach((t, k) => t.addEventListener('click', () => {
      if (letters[order[k]] === letters[pos]) {
        slots[pos].textContent = letters[pos];
        slots[pos].classList.add('filled');
        t.disabled = true;
        fx.tap();
        pos += 1;
        if (pos === letters.length) resolve();
      } else {
        mistakes += 1;
        ctx.state.combo = 0;
        fx.wrong(t);
      }
    }));
  });
  const ms = Date.now() - t0;
  const ok = mistakes === 0;
  await verdict(slots[slots.length - 1], ok, {
    say: item.en,
    text: ok ? `${item.en} = ${item.he}` : `השלמת את המילה ${item.en}! בפעם הבאה בלי טעויות.`,
  });
  return { correct: ok, ms };
}
