// Fix the Mistake — קוראים משפט עם טעות אחת ולוחצים על המילה השגויה.
import { el } from '../ui.js';
import { runQuiz, waitForChoice } from './kit.js';

export const play = ({ host, ctx, items }) => runQuiz({ host, ctx, items, ask, min: 3, max: 6 });

async function ask({ stage, item, ctx, verdict, t0 }) {
  const tiles = item.tokens.map((w) => el('button', { class: 'word-tile', type: 'button' }, w));
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Fix the Mistake'),
    el('h2', { class: 'h2' }, 'יש כאן טעות אחת. לחץ על המילה השגויה'),
    el('div', { class: 'card big', style: { minHeight: '150px', display: 'flex', alignItems: 'center', justifyContent: 'center' } },
      el('div', { class: 'tile-row' }, tiles)));
  const i = await waitForChoice(tiles);
  const ms = Date.now() - t0;
  const ok = i === item.badIndex;
  tiles.forEach((t, idx) => {
    t.disabled = true;
    t.style.opacity = 1;
    if (idx === item.badIndex) t.classList.add(ok ? 'ok' : 'bad');
    else if (idx === i) t.classList.add('bad');
  });
  await verdict(tiles[i], ok, {
    say: item.en,
    slow: true,
    text: `המשפט הנכון:\n${item.en}\n${item.why}`,
  });
  return { correct: ok, ms };
}
