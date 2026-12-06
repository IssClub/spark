// Listen & Pick — שומעים מילה ובוחרים את התמונה.
import { el, icons } from '../ui.js';
import { pickDistractors } from '../content.js';
import { runQuiz, shuffle, waitForChoice } from './kit.js';

export const play = ({ host, ctx, items }) => runQuiz({ host, ctx, items, ask });

async function ask({ stage, item, ctx, verdict, t0 }) {
  const opts = shuffle([item, ...pickDistractors(item, ctx.words, 3, { rng: ctx.rng })], ctx.rng);
  const say = () => ctx.speak(item.en);
  const buttons = opts.map((o) => el('button', { class: 'pic-opt', type: 'button', 'aria-label': 'תמונה' },
    el('img', { src: o.img, alt: '' }), el('span', { class: 'cap', style: { minHeight: '22px' } }, ' ')));
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Listen & Pick'),
    el('h2', { class: 'h2' }, 'מה שמעת? בחר את התמונה'),
    el('button', { class: 'speak-btn', type: 'button', 'aria-label': 'השמע שוב', onclick: say, html: icons.speaker(34) }),
    el('div', { class: 'pic-grid c2' }, buttons),
  );
  setTimeout(say, 350);
  const i = await waitForChoice(buttons);
  const ms = Date.now() - t0;
  const ok = opts[i].key === item.key;
  buttons.forEach((b, idx) => {
    b.disabled = true;
    b.querySelector('.cap').textContent = opts[idx].en;
    if (opts[idx].key === item.key) b.classList.add('ok');
    else if (idx === i) b.classList.add('bad');
  });
  await verdict(buttons[i], ok, {
    text: ok ? `${item.en} = ${item.he}` : `זה היה ${item.en}, ${item.he}. נחזור על זה.`,
  });
  return { correct: ok, ms };
}
