// Comparing — יותר והכי: משלימים את צורת ההשוואה (bigger, the biggest, more beautiful).
import { el } from '../ui.js';
import { runQuiz, shuffle, waitForChoice } from './kit.js';
import { degreeRow } from '../visuals.js';

export const play = ({ host, ctx, items }) => runQuiz({ host, ctx, items, ask, min: 4, max: 7, variants: 2 });

/** מסיחים אמינים לפי סוג שם התואר: קצר (bigger), ארוך (more beautiful) או לא סדיר (better). */
function wrongForms(item, askSup) {
  const w = [];
  if (askSup) {
    w.push(item.comp);
    w.push(item.type === 'long' ? `${item.base}est` : `most ${item.base}`);
  } else {
    w.push(item.sup);
    w.push(item.type === 'long' ? `${item.base}er` : `more ${item.base}`);
  }
  return w;
}

async function ask({ stage, item, ctx, verdict, t0, avoid }) {
  let askSup = ctx.rng() < 0.45;
  if (avoid.has(askSup ? 'sup' : 'comp')) askSup = !askSup; // הקשר אחר: יותר ↔ הכי
  const answer = askSup ? item.sup : item.comp;
  const sentence = askSup ? item.exSup : item.ex;
  const opts = shuffle([answer, ...wrongForms(item, askSup)], ctx.rng);
  const [before, after] = sentence.split('___');
  const hintPic = degreeRow(item, askSup ? 3 : 2); // רמז ציורי בלי מילים; המילים נוספות אחרי התשובה
  const gap = el('span', { class: 'gap' }, ' ');
  const buttons = opts.map((o) => el('button', { class: 'opt long ltr', type: 'button', style: { textAlign: 'center' } }, o));
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Comparing'),
    el('h2', { class: 'h2' }, askSup ? 'איזו צורה מתאימה? (הכי)' : 'איזו צורה מתאימה? (יותר)'),
    el('div', { class: 'card big cloze' }, before, gap, after),
    hintPic && el('div', { class: 'vis-hint' }, hintPic),
    el('div', { class: 'tile-row', style: { gap: '8px' } },
      el('span', { class: 'pos-chip ltr' }, item.base), el('span', { class: 'pos-chip' }, item.he)),
    el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', direction: 'ltr' } }, buttons));
  const i = await waitForChoice(buttons);
  const ms = Date.now() - t0;
  const ok = opts[i] === answer;
  gap.textContent = answer;
  gap.classList.add('filled');
  buttons.forEach((b, k) => { b.disabled = true; if (opts[k] === answer) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
  hintPic?.showCaptions(askSup ? [item.base, item.comp, item.sup] : [item.base, item.comp]);
  const filled = sentence.replace('___', answer);
  await verdict(buttons[i], ok, {
    say: filled, slow: true,
    text: `${filled}\n${item.base} · ${item.comp} · ${item.sup}\n${item.type === 'long' ? 'שם תואר ארוך: מוסיפים מילה לפניו' : item.type === 'irregular' ? 'שם תואר מיוחד: צריך לזכור' : 'שם תואר קצר: מוסיפים סיומת'}`,
  });
  return { correct: ok, ms, variant: askSup ? 'sup' : 'comp' };
}
