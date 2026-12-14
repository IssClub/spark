// Opposites — מה ההפך? בוחרים את המילה ההפוכה מבין כמה מילים.
import { el, icons } from '../ui.js';
import { runQuiz, shuffle, waitForChoice } from './kit.js';
import { oppositePanel, oppositeRow } from '../visuals.js';

export const play = ({ host, ctx, items }) => runQuiz({ host, ctx, items, ask, min: 4, max: 7, variants: 2 });

async function ask({ stage, item, ctx, verdict, t0, avoid }) {
  let reverse = ctx.rng() < 0.5;
  if (avoid.has(reverse ? 'rev' : 'fwd')) reverse = !reverse; // הקשר אחר: מהמילה השנייה בזוג
  const [word, he, answer, answerHe] = reverse ? [item.b, item.heB, item.a, item.heA] : [item.a, item.heA, item.b, item.heB];
  // מסיחים: מילים מזוגות אחרים (לא אחת משתי המילים של הזוג הנוכחי)
  const others = ctx.content.byKind('opposite').filter((x) => x.key !== item.key).flatMap((x) => [x.a, x.b]);
  const wrong = shuffle([...new Set(others)].filter((w) => w !== word && w !== answer), ctx.rng).slice(0, 3);
  const opts = shuffle([answer, ...wrong], ctx.rng);
  const buttons = opts.map((o) => el('button', { class: 'opt ltr', type: 'button' }, o));
  const speak = () => ctx.speak(word);
  const hint = oppositePanel(item, reverse ? 'b' : 'a'); // ציור של המילה שנשאלת (לא של התשובה)
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Opposites'),
    el('h2', { class: 'h2' }, 'מה ההפך?'),
    el('div', { class: 'prompt-card' },
      el('div', { class: 'ltr', style: { display: 'flex', alignItems: 'center', gap: '12px' } },
        el('span', { class: 'word-big' }, word),
        el('button', { class: 'icon-btn lilac', type: 'button', 'aria-label': 'השמע', style: { width: '48px', height: '48px' }, onclick: speak, html: icons.speaker(24) })),
      el('div', { class: 'muted', style: { fontSize: '20px', fontWeight: 600 } }, he),
      hint && el('div', { class: 'vis-hint' }, hint)),
    el('div', { class: 'opt-grid' }, buttons));
  setTimeout(speak, 300);
  const i = await waitForChoice(buttons);
  const ms = Date.now() - t0;
  const ok = opts[i] === answer;
  buttons.forEach((b, k) => { b.disabled = true; if (opts[k] === answer) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
  const pic = oppositeRow(item); // אחרי התשובה: שני הציורים עם המילים
  if (pic) { pic.showCaptions([item.a, item.b]); stage.append(el('div', { style: { marginTop: '12px' } }, pic)); }
  await verdict(buttons[i], ok, { say: answer, text: `${word} (${he}) הפוך מ-${answer} (${answerHe})` });
  return { correct: ok, ms, variant: reverse ? 'rev' : 'fwd' };
}
