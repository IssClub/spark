// kit.js — כלים משותפים לכל הפעילויות: רשימת שאלות, משוב אחיד, ושחזור על טעויות.
// כל פעילות כותבת רק את הפונקציה ask() של שאלה אחת, וה-kit דואג לשאר.
import { el } from '../ui.js';
import { fx, createMascot } from '../fx/index.js';

export const shuffle = (arr, rng = Math.random) =>
  arr.map((v) => [rng(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

const OK_TITLES = ['מעולה!', 'יפה מאוד!', 'כל הכבוד!', 'בול!', 'נהדר!', 'יופי!'];
const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

/**
 * רשימת שאלות בלי חזרות: כל פריט נשאל לכל היותר כמספר צורות השאלה שלו (variants), ולא פעמיים ברצף.
 * אם אין מספיק שאלות שונות, הרשימה קצרה יותר מהמינימום (עדיף סשן קצר מאותה שאלה שוב ושוב).
 */
export function buildQuestions(items, { min = 4, max = 8, rng = Math.random, variants = 1 } = {}) {
  const vcount = typeof variants === 'function' ? variants : () => variants;
  const capacity = items.reduce((s, it) => s + vcount(it), 0);
  const target = Math.min(max, capacity, Math.max(min, items.length));
  const asked = new Map();
  const list = [];
  let pool = [];
  while (list.length < target) {
    if (!pool.length) pool = shuffle(items.filter((it) => (asked.get(it.key) || 0) < vcount(it)), rng);
    if (!pool.length) break;
    let next = pool.shift();
    if (list.length && next.key === list[list.length - 1].key && pool.length) { pool.push(next); next = pool.shift(); }
    asked.set(next.key, (asked.get(next.key) || 0) + 1);
    list.push(next);
  }
  return list;
}

/** משוב אחרי תשובה: אפקטים, קמע, הסבר, וכפתור "המשך". מחזיר Promise שנפתר בלחיצה. */
export function makeVerdict(stage, ctx) {
  return (target, ok, { text = '', say, slow = false } = {}) => new Promise((resolve) => {
    const s = ctx.state;
    if (ok) { s.combo += 1; fx.correct(target, { combo: s.combo }); } else { s.combo = 0; fx.wrong(target); }
    if (say) ctx.speak(say, { slow, delay: ok ? 700 : 450 }); // קודם הפידבק, ואז ההקראה
    const mascot = createMascot({ size: 60, mood: ok ? 'cheer' : 'oops' });
    if (ok) mascot.jump();
    const title = ok ? (s.combo >= 3 ? `וואו, ${s.combo} ברצף!` : pick(OK_TITLES, ctx.rng)) : 'כמעט!';
    const btn = el('button', { class: 'btn', type: 'button', onclick: () => { fx.tap(); resolve(); } }, 'המשך');
    const panel = el('div', { class: 'fb ' + (ok ? 'ok' : 'bad'), style: { marginTop: 'auto' } },
      el('div', { class: 'fb-row' }, mascot.el, el('div', {}, el('div', { class: 'fb-title' }, title), el('div', {}, text))),
      btn,
    );
    stage.append(panel);
    panel.scrollIntoView?.({ block: 'end', behavior: 'smooth' });
  });
}

/**
 * מריץ סדרת שאלות. ask({stage, item, ctx, verdict, t0}) מציגה שאלה אחת ומחזירה {correct, ms}.
 * טעות מוחזרת פעם אחת בסוף, כדי שהילד יצליח בה, אבל לא נספרת בציון.
 * variants: כמה צורות שאלה שונות יש לפריט (מספר או פונקציה). ask בוחרת צורה שאינה ב-avoid ומחזירה variant.
 * מחזיר { total, correct, avgMs, answers:[{key, correct, ms}] } לפי הניסיון הראשון.
 */
export async function runQuiz({ host, ctx, items, ask, min = 4, max = 8, retry = true, variants = 1 }) {
  const used = new Map(); // key -> צורות שאלה שכבר נשאלו על הפריט (ask מקבלת avoid ומחזירה variant)
  const queue = buildQuestions(items, { min, max, rng: ctx.rng, variants }).map((item) => ({ item, counted: true }));
  const answers = [];
  const retried = new Set();
  let done = 0;
  while (queue.length) {
    const q = queue.shift();
    const stage = el('div', { class: 'stage' });
    host.replaceChildren(stage);
    ctx.setProgress(done / (done + queue.length + 1));
    const seen = used.get(q.item.key) || new Set();
    const r = await ask({ stage, item: q.item, ctx, verdict: makeVerdict(stage, ctx), t0: Date.now(), avoid: seen });
    if (r.variant !== undefined) used.set(q.item.key, seen.add(r.variant));
    done += 1;
    if (q.counted) {
      answers.push({ key: q.item.key, correct: !!r.correct, ms: r.ms });
      if (retry && !r.correct && !retried.has(q.item.key)) { retried.add(q.item.key); queue.push({ item: q.item, counted: false }); }
    }
  }
  ctx.setProgress(1);
  const correct = answers.filter((a) => a.correct).length;
  const avgMs = answers.length ? Math.round(answers.reduce((s, a) => s + a.ms, 0) / answers.length) : null;
  return { total: answers.length, correct, avgMs, answers };
}

/** אחרי שענו, כפתורי התמונות נשארים לחיצים: לחיצה על תמונה מקריאה את המילה שלה (בלי כפתור רמקול). */
export function makeSpeakable(buttons, opts, ctx, textOf = (o) => o.en) {
  buttons.forEach((b, i) => {
    b.disabled = false;
    b.classList.add('speakable');
    b.addEventListener('click', () => { fx.tap(); ctx.speak(textOf(opts[i])); });
  });
}

/** שורה ב"אפשרויות": מחכה ללחיצה על אחד הכפתורים ומחזיר את האינדקס שלו. */
export const waitForChoice = (buttons) =>
  new Promise((resolve) => buttons.forEach((b, i) => b.addEventListener('click', () => resolve(i), { once: true })));

export const picture = (item, size = 140) =>
  el('div', { class: 'pic-card' }, el('img', { src: item.img, alt: '', width: size, height: size }));
