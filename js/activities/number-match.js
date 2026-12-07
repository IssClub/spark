// Number Match — ספרה ← מילה, מילה ← ספרה, שמיעה ← ספרה, וחשבון באנגלית.
import { el, icons } from '../ui.js';
import { numberLabel } from '../constants.js';
import { runQuiz, shuffle, waitForChoice } from './kit.js';

export const play = ({ host, ctx, items }) =>
  runQuiz({ host, ctx, items: items.filter((it) => it.value !== undefined), ask, min: 4, max: 7, variants: 3 });

const speakBtn = (onclick) =>
  el('button', { class: 'speak-btn', type: 'button', 'aria-label': 'השמע', onclick, html: icons.speaker(34) });

/** מספרים רגילים (לא סודרים) לפי ערך, לבניית שאלות חשבון ומסיחים. */
function numberWords(ctx) {
  const m = new Map();
  for (const w of ctx.words) if (w.value !== undefined && !w.ordinal) m.set(w.value, w);
  return m;
}

function pickMode(item, ctx, byValue, avoid) {
  const modes = ['digit2word', 'word2digit', 'hear2digit'];
  const canMath = !item.ordinal && item.value >= 2 && item.value <= 20 &&
    [...byValue.keys()].some((a) => a >= 1 && byValue.has(item.value - a) && item.value - a >= 1);
  if (canMath) modes.push('math', 'math');
  const fresh = modes.filter((m) => !avoid.has(m)); // קודם צורות שעוד לא נשאלו על המספר הזה
  const from = fresh.length ? fresh : modes;
  return from[Math.floor(ctx.rng() * from.length)];
}

/** מסיחים מספריים: הערכים הקרובים ביותר לערך הנכון. */
function nearDigits(item, ctx, byValue, n) {
  const vals = ctx.words.filter((w) => w.value !== undefined && w.ordinal === item.ordinal && w.value !== item.value);
  return vals.sort((a, b) => Math.abs(a.value - item.value) - Math.abs(b.value - item.value) || ctx.rng() - 0.5).slice(0, n + 2)
    .sort(() => ctx.rng() - 0.5).slice(0, n);
}

async function ask({ stage, item, ctx, verdict, t0, avoid }) {
  const byValue = numberWords(ctx);
  const mode = pickMode(item, ctx, byValue, avoid);
  const label = numberLabel(item);
  let head;
  let options;     // [{ text, right }]
  let say = null;
  let right;

  if (mode === 'digit2word') {
    head = [el('h2', { class: 'h2' }, 'איך אומרים את המספר באנגלית?'), el('div', { class: 'prompt-card' }, el('span', { class: 'num-big ltr' }, label))];
    options = [item, ...nearDigits(item, ctx, byValue, 3)].map((o) => ({ text: o.en, key: o.key }));
    right = item.key;
  } else if (mode === 'word2digit' || mode === 'hear2digit') {
    say = () => ctx.speak(item.en);
    head = mode === 'word2digit'
      ? [el('h2', { class: 'h2' }, 'איזה מספר זה?'), el('div', { class: 'prompt-card' }, el('div', { class: 'ltr', style: { display: 'flex', alignItems: 'center', gap: '12px' } }, el('span', { class: 'word-big' }, item.en), speakBtn(say)))]
      : [el('h2', { class: 'h2' }, 'מה שמעת? בחר את המספר'), speakBtn(say)];
    options = [item, ...nearDigits(item, ctx, byValue, 3)].map((o) => ({ text: numberLabel(o), key: o.key }));
    right = item.key;
  } else {
    // חשבון: a + b = value
    const parts = [...byValue.keys()].filter((a) => a >= 1 && byValue.has(item.value - a) && item.value - a >= 1);
    const a = parts[Math.floor(ctx.rng() * parts.length)];
    const b = item.value - a;
    const sentence = `${byValue.get(a).en} plus ${byValue.get(b).en} equals?`;
    say = () => ctx.speak(sentence);
    head = [el('h2', { class: 'h2' }, 'כמה זה?'), el('div', { class: 'prompt-card' }, el('div', { class: 'math-q' }, `${byValue.get(a).en} + ${byValue.get(b).en} = ?`), speakBtn(say))];
    options = [item, ...nearDigits(item, ctx, byValue, 3)].map((o) => ({ text: String(o.value), key: o.key }));
    right = item.key;
  }
  options = shuffle(options, ctx.rng);
  const buttons = options.map((o) => el('button', { class: 'opt ltr', type: 'button' }, o.text));
  stage.append(el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Number Match'), ...head, el('div', { class: 'opt-grid' }, buttons));
  if (mode === 'hear2digit') setTimeout(say, 350);

  const i = await waitForChoice(buttons);
  const ms = Date.now() - t0;
  const ok = options[i].key === right;
  buttons.forEach((b, k) => { b.disabled = true; if (options[k].key === right) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
  await verdict(buttons[i], ok, {
    say: item.en,
    text: ok ? `${label} = ${item.en}` : `התשובה הנכונה: ${label} = ${item.en}`,
  });
  return { correct: ok, ms, variant: mode };
}
