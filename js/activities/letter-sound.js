// Letter Sound — רואים אות, שומעים את הצליל, ובוחרים תמונה שמתחילה בו.
import { el, icons } from '../ui.js';
import { runQuiz, shuffle, waitForChoice, makeSpeakable } from './kit.js';

export const play = ({ host, ctx, items }) => runQuiz({ host, ctx, items, ask, min: 4, max: 6 });

const initial = (w) => w.en[0].toLowerCase();

async function ask({ stage, item, ctx, verdict, t0 }) {
  const letter = item.lower;
  const starts = ctx.pics.filter((w) => initial(w) === letter);
  const right = starts.length ? starts[Math.floor(ctx.rng() * starts.length)] : ctx.content.byKey.get(item.wordKey);
  // שני מסיחים שמתחילים באותיות שונות, זו מזו ומהאות הנכונה
  const others = shuffle(ctx.pics.filter((w) => initial(w) !== letter), ctx.rng);
  const wrong = [];
  for (const w of others) { if (wrong.length < 2 && !wrong.some((x) => initial(x) === initial(w))) wrong.push(w); }
  const opts = shuffle([right, ...wrong], ctx.rng);
  const say = () => ctx.speak(`${item.upper}.`); // רק שם האות, בלי מילה, כדי לא לגלות את התשובה
  const buttons = opts.map((o) => el('button', { class: 'pic-opt', type: 'button', 'aria-label': 'תמונה' },
    el('img', { src: o.img, alt: '' }), el('span', { class: 'cap', style: { minHeight: '22px' } }, ' ')));
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Letter Sound'),
    el('div', { class: 'letter-card' },
      el('div', { class: 'ltr', style: { display: 'flex', alignItems: 'baseline', gap: '14px' } },
        el('span', { class: 'big' }, item.upper), el('span', { class: 'small-l' }, item.lower)),
      el('button', { class: 'speak-btn', type: 'button', 'aria-label': 'השמע את הצליל', onclick: say, html: icons.speaker(34) }),
    ),
    el('h2', { class: 'h2' }, 'איזו תמונה מתחילה ב-', el('span', { class: 'ltr' }, item.upper), '?'),
    el('div', { class: 'pic-grid c3' }, buttons),
  );
  setTimeout(say, 350);
  const i = await waitForChoice(buttons);
  const ms = Date.now() - t0;
  const ok = opts[i] === right;
  buttons.forEach((b, idx) => {
    b.disabled = true;
    b.querySelector('.cap').textContent = opts[idx].en;
    if (opts[idx] === right) b.classList.add('ok');
    else if (idx === i) b.classList.add('bad');
  });
  makeSpeakable(buttons, opts, ctx);
  ctx.speak(opts[i].en, { delay: 700 });
  await verdict(buttons[i], ok, {
    text: ok
      ? `${right.en} מתחיל ב-${item.upper}, כמו ${item.hintHe} בעברית.`
      : `${opts[i].en} מתחיל באות אחרת. ${right.en} מתחיל ב-${item.upper}.`,
  });
  return { correct: ok, ms };
}
