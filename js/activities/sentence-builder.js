// Sentence Builder — רואים משפט בעברית ומסדרים אותו באנגלית מתוך מילים מעורבבות.
import { el } from '../ui.js';
import { fx } from '../fx/index.js';
import { runQuiz, shuffle } from './kit.js';

export const play = ({ host, ctx, items }) => runQuiz({ host, ctx, items, ask, min: 3, max: 6 });

async function ask({ stage, item, ctx, verdict, t0 }) {
  const words = item.tokens;
  let order = shuffle(words.map((_, i) => i), ctx.rng);
  for (let k = 0; k < 6 && order.every((v, i) => v === i) && words.length > 1; k++) order = shuffle(order, ctx.rng);

  const line = el('div', { class: 'build-line', 'aria-label': 'המשפט שלך' });
  const pool = el('div', { class: 'tile-row' });
  const placed = []; // { tile (בכרטיסים), chip (בשורה) }
  let finished = false;

  const tiles = order.map((i) => {
    const t = el('button', { class: 'word-tile', type: 'button' }, words[i]);
    t.addEventListener('click', () => place(t, words[i]));
    return t;
  });
  tiles.forEach((t) => pool.append(t));

  function place(tile, word) {
    if (finished) return;
    fx.tap();
    tile.disabled = true;
    const chip = el('button', { class: 'word-tile placed', type: 'button' }, word);
    chip.addEventListener('click', () => {
      if (finished) return;
      fx.tap();
      line.removeChild(chip);
      tile.disabled = false;
      placed.splice(placed.findIndex((p) => p.chip === chip), 1);
    });
    line.append(chip);
    placed.push({ chip, word });
    if (placed.length === words.length) finish();
  }

  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  function finish() {
    finished = true;
    const ok = placed.every((p, i) => p.word === words[i]);
    placed.forEach((p, i) => p.chip.classList.add(p.word === words[i] ? 'ok' : 'bad'));
    resolveDone(ok);
  }

  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Sentence Builder'),
    el('h2', { class: 'h2' }, 'סדר את המשפט באנגלית'),
    el('div', { class: 'prompt-card', style: { minHeight: '110px' } }, el('span', { style: { fontSize: '26px', fontWeight: 600 } }, item.he)),
    line, pool);

  const ok = await done;
  const ms = Date.now() - t0;
  await verdict(line, ok, {
    say: item.en,
    slow: true,
    text: ok ? item.en : `המשפט הנכון:\n${item.en}`,
  });
  return { correct: ok, ms };
}
