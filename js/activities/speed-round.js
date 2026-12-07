// Speed Round — כמה שיותר תשובות נכונות לפני שנגמר הזמן.
import { el } from '../ui.js';
import { fx } from '../fx/index.js';
import { pickDistractors } from '../content.js';
import { makeVerdict, shuffle } from './kit.js';
import { modeFor, questionView, optionButton } from './word-match.js';

const SECONDS = 45;
const MAX_ANSWERS = 20;
const MAX_PER_WORD = 2; // אותה מילה לא חוזרת יותר מפעמיים

export async function play({ host, ctx, items }) {
  const stage = el('div', { class: 'stage' });
  host.replaceChildren(stage);
  const fill = el('i', { style: { width: '100%', transition: `width ${SECONDS}s linear` } });
  const score = el('span', { class: 'h3', style: { color: 'var(--mint)' } }, '0');
  const qBox = el('div', { class: 'stage', style: { gap: '14px', flex: 1, animation: 'none' } });
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)', display: 'flex', justifyContent: 'space-between' } },
      el('span', {}, 'Speed Round'), el('span', {}, 'נכון: ', score)),
    el('div', { class: 'bar thick' }, fill),
    qBox);
  requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = '0%'; }));

  const deadline = Date.now() + SECONDS * 1000;
  const answers = [];
  let right = 0;
  let queue = [];
  let last = null;
  const asked = new Map();

  while (Date.now() < deadline && answers.length < MAX_ANSWERS) {
    if (!queue.length) {
      queue = shuffle(items.filter((it) => (asked.get(it.key) || 0) < MAX_PER_WORD), ctx.rng);
      if (!queue.length) break; // כל המילים כבר נשאלו פעמיים: מסיימים מוקדם
      if (queue.length > 1 && queue[0].key === last) queue.push(queue.shift()); // לא אותה מילה פעמיים ברצף בין סבבים
    }
    const item = queue.shift();
    last = item.key;
    asked.set(item.key, (asked.get(item.key) || 0) + 1);
    const level = ctx.levelOf ? ctx.levelOf(item) : 1;
    const mode = item.img && level < 2 ? 'pic' : modeFor(item, ctx);
    const pool = mode === 'pic' ? (ctx.pics || ctx.words) : ctx.words;
    const opts = shuffle([item, ...pickDistractors(item, pool, 2, { rng: ctx.rng, preferSame: 1 })], ctx.rng);
    const view = questionView(item, mode, ctx);
    const buttons = opts.map((o) => optionButton(mode, view.label(o)));
    qBox.replaceChildren(...view.nodes, el('div', { class: 'opt-grid', style: { gridTemplateColumns: '1fr' } }, buttons));
    if (view.autoSpeak) view.autoSpeak();
    const t0 = Date.now();

    const i = await new Promise((resolve) => {
      buttons.forEach((b, k) => b.addEventListener('click', () => resolve(k), { once: true }));
      setTimeout(() => resolve(-1), Math.max(300, deadline - Date.now() + 200)); // נגמר הזמן באמצע שאלה
    });
    if (i === -1) break;
    const ok = opts[i].key === item.key;
    answers.push({ key: item.key, correct: ok, ms: Date.now() - t0 });
    buttons.forEach((b, k) => { b.disabled = true; if (opts[k].key === item.key) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
    if (ok) { right += 1; ctx.state.combo += 1; score.textContent = String(right); fx.correct(buttons[i], { combo: ctx.state.combo }); ctx.speak(item.en, { delay: 600 }); }
    else { ctx.state.combo = 0; fx.wrong(buttons[i]); } // הרצף משותף לכל הסשן
    ctx.setProgress(Math.min(1, (SECONDS * 1000 - (deadline - Date.now())) / (SECONDS * 1000)));
    await new Promise((r) => setTimeout(r, ok ? 450 : 800));
  }
  fill.style.transition = 'none';
  ctx.setProgress(1);

  const correct = answers.filter((a) => a.correct).length;
  const avgMs = answers.length ? Math.round(answers.reduce((s, a) => s + a.ms, 0) / answers.length) : null;
  qBox.replaceChildren();
  await makeVerdict(stage, ctx)(score, correct > 0, {
    text: `הזמן נגמר! ענית נכון על ${correct} מתוך ${answers.length}.`,
  });
  return { total: answers.length, correct, avgMs, answers };
}
