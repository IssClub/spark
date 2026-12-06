// Word Rain — מילים נופלות מלמעלה, ותופסים את הנכונה לפני שהיא מגיעה למטה.
import { el } from '../ui.js';
import { pickDistractors } from '../content.js';
import { runQuiz, shuffle, picture } from './kit.js';

export const play = ({ host, ctx, items }) => runQuiz({ host, ctx, items, ask, min: 4, max: 6 });

const ARENA_H = 340;

async function ask({ stage, item, ctx, verdict, t0 }) {
  const level = ctx.levelOf ? ctx.levelOf(item) : 1;
  const base = level < 2 ? 8500 : 6800;
  const opts = shuffle([item, ...pickDistractors(item, ctx.words, 2, { rng: ctx.rng, preferSame: 1 })], ctx.rng);
  const lanes = shuffle([0, 1, 2], ctx.rng);
  const arena = el('div', { class: 'rain', style: { height: ARENA_H + 'px' } });
  const cards = opts.map((o, k) => {
    const c = el('button', { class: 'rain-card ltr', type: 'button', style: { left: `${lanes[k] * 33.3 + 1.5}%` } }, o.en);
    arena.append(c);
    return c;
  });
  const prompt = item.img && level < 2
    ? picture(item, 90)
    : el('div', { class: 'prompt-card', style: { minHeight: '90px' } }, el('span', { class: 'he-big', style: { fontSize: '34px' } }, item.he));
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Word Rain'),
    el('h2', { class: 'h2' }, 'תפוס את המילה באנגלית'),
    prompt, arena);

  // כל כרטיס נופל במהירות קצת שונה ומתחיל בהפרש זמן
  const anims = cards.map((c, k) => c.animate(
    [{ transform: 'translateY(-70px)' }, { transform: `translateY(${ARENA_H}px)` }],
    { duration: base + k * 900, delay: k * 600, easing: 'linear', fill: 'both' }));

  const result = await new Promise((resolve) => {
    cards.forEach((c, k) => c.addEventListener('click', () => resolve({ k, how: 'tap' })));
    const right = opts.findIndex((o) => o.key === item.key);
    anims[right].onfinish = () => resolve({ k: -1, how: 'miss' });
  });
  const ms = Date.now() - t0;
  if (result.how === 'tap') anims.forEach((a) => a.pause()); // בהחמצה הכרטיסים כבר בתחתית
  const right = opts.findIndex((o) => o.key === item.key);
  const ok = result.how === 'tap' && result.k === right;
  cards.forEach((c, k) => { c.disabled = true; if (k === right) c.classList.add('ok'); else if (k === result.k) c.classList.add('bad'); });
  await verdict(cards[result.k >= 0 ? result.k : right], ok, {
    say: item.en,
    text: ok ? `${item.en} = ${item.he}` : result.how === 'miss' ? `לא הספקת לתפוס. זה היה ${item.en} = ${item.he}.` : `זה היה ${item.en} = ${item.he}. נחזור על זה.`,
  });
  return { correct: ok, ms };
}
