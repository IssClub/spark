// Word Match — תמונה ← מילה, מילה ← תרגום, או תרגום ← מילה. מילים בלי תמונה עובדות בשני האחרונים.
import { el, icons } from '../ui.js';
import { pickDistractors } from '../content.js';
import { runQuiz, shuffle, waitForChoice, picture } from './kit.js';

/** rounds / retry: לאתגרים בין אחים (מספר שאלות קבוע, בלי ניסיון חוזר על טעויות). */
export const play = ({ host, ctx, items, rounds, retry = true }) =>
  runQuiz({ host, ctx, items, ask, retry, variants: (it) => (it.img ? 3 : 2), ...(rounds ? { min: rounds, max: rounds } : {}) });

/** בחירת סוג השאלה: תמונה (אם יש), או תרגום לכאן ולכאן. ברמות גבוהות פחות תמונה ויותר שליפה מהזיכרון. */
export function modeFor(item, ctx, avoid = new Set()) {
  const level = ctx.levelOf ? ctx.levelOf(item) : 1;
  let mode;
  if (item.img && (level < 2 || ctx.rng() < 0.5)) mode = 'pic';
  else mode = ctx.rng() < (level < 2.5 ? 0.65 : 0.45) ? 'en2he' : 'he2en';
  if (avoid.has(mode)) { // כבר נשאלה בצורה הזו: עוברים לצורה אחרת (הקשר אחר)
    const other = [...(item.img ? ['pic'] : []), 'en2he', 'he2en'].filter((m) => !avoid.has(m));
    if (other.length) mode = other[Math.floor(ctx.rng() * other.length)];
  }
  return mode;
}

/** תוכן השאלה וצורת התשובות לפי הסוג. משותף ל-Word Match ול-Speed Round. */
export function questionView(item, mode, ctx) {
  const speak = () => ctx.speak(item.en);
  const nodes = {
    pic: [el('h2', { class: 'h2' }, 'איזו מילה מתאימה לתמונה?'), picture(item)],
    en2he: [el('h2', { class: 'h2' }, 'מה פירוש המילה?'),
      el('div', { class: 'prompt-card' },
        el('div', { class: 'ltr', style: { display: 'flex', alignItems: 'center', gap: '12px' } },
          el('span', { class: 'word-big' }, item.en),
          el('button', { class: 'icon-btn lilac', type: 'button', 'aria-label': 'השמע', style: { width: '48px', height: '48px' }, onclick: speak, html: icons.speaker(24) })))],
    he2en: [el('h2', { class: 'h2' }, 'איך אומרים באנגלית?'),
      el('div', { class: 'prompt-card' }, el('span', { class: 'he-big' }, item.he))],
  }[mode];
  return { nodes, label: (o) => (mode === 'en2he' ? o.he : o.en), autoSpeak: mode === 'en2he' ? speak : null };
}

export const optionButton = (mode, text) => el('button', {
  class: 'opt' + (mode === 'en2he' ? ' he' : ' ltr') + (text.length > 12 ? ' long' : ''), type: 'button',
  style: mode === 'en2he' ? { unicodeBidi: 'plaintext' } : {},
}, text);

async function ask({ stage, item, ctx, verdict, t0, avoid }) {
  const mode = modeFor(item, ctx, avoid);
  const pool = mode === 'pic' ? (ctx.pics || ctx.words) : ctx.words;
  const opts = shuffle([item, ...pickDistractors(item, pool, 3, { rng: ctx.rng, preferSame: mode === 'pic' ? 1 : 2 })], ctx.rng);
  const view = questionView(item, mode, ctx);
  const buttons = opts.map((o) => optionButton(mode, view.label(o)));
  stage.append(el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Word Match'), ...view.nodes,
    el('div', { class: 'opt-grid' }, buttons));
  if (view.autoSpeak) setTimeout(view.autoSpeak, 300);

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
  return { correct: ok, ms, variant: mode };
}
