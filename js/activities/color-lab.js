// Color Lab — מעבדת צבעים: שומעים צבע, מזהים צבע של חפץ, "צובעים" תמונה אפורה, ומערבבים צבעים.
import { el, icons } from '../ui.js';
import { runQuiz, shuffle, waitForChoice, makeSpeakable } from './kit.js';

export const play = ({ host, ctx, items }) =>
  runQuiz({ host, ctx, items: items.filter((it) => it.topic === 'colors'), ask, min: 4, max: 7, variants: 2 });

// ערבובי צבעים: [צבע א, צבע ב, תוצאה]
const MIXES = [['red', 'yellow', 'orange'], ['blue', 'yellow', 'green'], ['red', 'blue', 'purple'], ['red', 'white', 'pink'], ['black', 'white', 'gray']];

const colorName = (w) => w.en; // 'red', 'blue'...
const dot = (w, size = 64) => el('img', { src: w.img, alt: '', width: size, height: size });

function pickMode(item, ctx, objects, avoid) {
  const modes = ['hear', 'name'];
  if (objects.length) modes.push('object', 'paint', 'paint');
  if (MIXES.some((m) => m[2] === colorName(item))) modes.push('mix', 'mix');
  const fresh = modes.filter((m) => !avoid.has(m)); // קודם צורות שעוד לא נשאלו על הצבע הזה
  const from = fresh.length ? fresh : modes;
  return from[Math.floor(ctx.rng() * from.length)];
}

async function ask({ stage, item, ctx, verdict, t0, avoid }) {
  const colors = ctx.words.filter((w) => w.topic === 'colors');
  const byName = new Map(colors.map((c) => [colorName(c), c]));
  const name = colorName(item);
  const objects = ctx.words.filter((w) => w.img && w.color === name);
  const mode = pickMode(item, ctx, objects, avoid);
  const others = shuffle(colors.filter((c) => c.key !== item.key), ctx.rng).slice(0, 3);
  const opts = shuffle([item, ...others], ctx.rng);
  const say = () => ctx.speak(name);
  let head;
  let asCircles = false;
  let revealPic = null;

  if (mode === 'hear') {
    asCircles = true;
    head = [el('h2', { class: 'h2' }, 'מה הצבע שנשמע? בחר אותו'), el('button', { class: 'speak-btn', type: 'button', 'aria-label': 'השמע', onclick: say, html: icons.speaker(34) })];
  } else if (mode === 'name') {
    head = [el('h2', { class: 'h2' }, 'איך קוראים לצבע הזה?'), el('div', { class: 'prompt-card' }, dot(item, 110))];
  } else if (mode === 'mix') {
    const [a, b] = shuffle(MIXES.filter((m) => m[2] === name), ctx.rng)[0];
    asCircles = true;
    head = [el('h2', { class: 'h2' }, 'מה יוצא מהערבוב?'),
      el('div', { class: 'prompt-card' }, el('div', { class: 'mix-row' }, dot(byName.get(a), 64), el('span', { class: 'math-q' }, '+'), dot(byName.get(b), 64), el('span', { class: 'math-q' }, '= ?')),
        el('div', { class: 'ltr muted', style: { fontWeight: 600 } }, `${a} + ${b}`))];
  } else {
    const obj = objects[Math.floor(ctx.rng() * objects.length)];
    const img = el('img', { src: obj.img, alt: '', width: 130, height: 130, class: mode === 'paint' ? 'gray-pic' : '' });
    if (mode === 'paint') {
      asCircles = true;
      revealPic = img;
      head = [el('h2', { class: 'h2' }, ['צבע את ', el('span', { class: 'ltr' }, obj.en), ': איזה צבע מתאים?']), el('div', { class: 'pic-card' }, img)];
    } else {
      head = [el('h2', { class: 'h2' }, ['מה הצבע של ', el('span', { class: 'ltr' }, obj.en), '?']), el('div', { class: 'pic-card' }, img)];
    }
  }

  const buttons = opts.map((o) => asCircles
    ? el('button', { class: 'pic-opt', type: 'button', 'aria-label': colorName(o) }, dot(o, 64), el('span', { class: 'cap', style: { minHeight: '22px' } }, ' '))
    : el('button', { class: 'opt ltr', type: 'button' }, colorName(o)));
  stage.append(el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Color Lab'), ...head,
    asCircles ? el('div', { class: 'pic-grid c2' }, buttons) : el('div', { class: 'opt-grid' }, buttons));
  if (mode === 'hear') setTimeout(say, 350);

  const i = await waitForChoice(buttons);
  const ms = Date.now() - t0;
  const ok = opts[i].key === item.key;
  buttons.forEach((b, k) => {
    b.disabled = true;
    const cap = b.querySelector('.cap');
    if (cap) cap.textContent = `${colorName(opts[k])} · ${opts[k].he}`;
    if (opts[k].key === item.key) b.classList.add('ok'); else if (k === i) b.classList.add('bad');
  });
  if (revealPic && ok) revealPic.classList.add('colored'); // התמונה "נצבעת"
  if (asCircles) makeSpeakable(buttons, opts, ctx, colorName);
  await verdict(buttons[i], ok, { say: name, text: ok ? `${name} = ${item.he}` : `הצבע הנכון: ${name} = ${item.he}` });
  return { correct: ok, ms, variant: mode };
}
