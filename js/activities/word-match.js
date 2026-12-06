// Word Match — רואים תמונה ובוחרים את המילה באנגלית.
import { el } from '../ui.js';
import { pickDistractors } from '../content.js';
import { runQuiz, shuffle, waitForChoice, picture } from './kit.js';

export const play = ({ host, ctx, items }) => runQuiz({ host, ctx, items, ask });

async function ask({ stage, item, ctx, verdict, t0 }) {
  const opts = shuffle([item, ...pickDistractors(item, ctx.words, 3, { rng: ctx.rng })], ctx.rng);
  const buttons = opts.map((o) => el('button', { class: 'opt ltr', type: 'button' }, o.en));
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Word Match'),
    el('h2', { class: 'h2' }, 'איזו מילה מתאימה לתמונה?'),
    picture(item),
    el('div', { class: 'opt-grid' }, buttons),
  );
  const i = await waitForChoice(buttons);
  const ms = Date.now() - t0;
  const ok = opts[i].key === item.key;
  buttons.forEach((b, idx) => {
    b.disabled = true;
    if (opts[idx].key === item.key) b.classList.add('ok');
    else if (idx === i) b.classList.add('bad');
  });
  await verdict(buttons[i], ok, {
    say: item.en,
    text: ok ? `${item.en} = ${item.he}` : `התשובה הנכונה: ${item.en} = ${item.he}. נחזור על זה.`,
  });
  return { correct: ok, ms };
}
