// Verb Forms — משלימים משפט בצורה הנכונה של הפועל (עבר פשוט, ובהמשך צורה שלישית).
import { el } from '../ui.js';
import { runQuiz, shuffle, waitForChoice } from './kit.js';

export const play = ({ host, ctx, items }) => runQuiz({ host, ctx, items, ask, min: 4, max: 7, variants: (it) => (it.ppEx ? 2 : 1) });

const regularized = (b) => (b.endsWith('e') ? `${b}d` : b.endsWith('y') && !/[aeiou]y$/.test(b) ? `${b.slice(0, -1)}ied` : `${b}ed`);

/** התשובה הנכונה ועוד שני מסיחים אמינים: צורת בסיס, הצורה השנייה, וצורה "מתוקננת" שגויה (goed). */
function buildOptions(item, answer, other) {
  const pool = [item.base, other, regularized(item.base), `${item.base}ing`];
  const wrong = [];
  for (const w of pool) if (w !== answer && !wrong.includes(w)) wrong.push(w);
  return [answer, ...wrong.slice(0, 2)];
}

async function ask({ stage, item, ctx, verdict, t0, avoid }) {
  let useParticiple = !!item.ppEx && ctx.rng() < 0.4;
  if (item.ppEx && avoid.has(useParticiple ? 'pp' : 'past')) useParticiple = !useParticiple; // הקשר אחר: עבר ↔ have/has
  const answer = useParticiple ? item.pp : item.past;
  const sentence = useParticiple ? item.ppEx : item.pastEx;
  const opts = shuffle(buildOptions(item, answer, useParticiple ? item.past : item.pp), ctx.rng);
  const [before, after] = sentence.split('___');
  const gap = el('span', { class: 'gap' }, ' ');
  const buttons = opts.map((o) => el('button', { class: 'opt ltr', type: 'button' }, o));
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Verb Forms'),
    el('h2', { class: 'h2' }, useParticiple ? 'איזו צורה של הפועל מתאימה? (אחרי have / has)' : 'איזו צורה של הפועל מתאימה?'),
    el('div', { class: 'card big cloze' }, before, gap, after),
    el('div', { class: 'tile-row', style: { gap: '8px' } },
      el('span', { class: 'pos-chip ltr' }, item.base), el('span', { class: 'pos-chip' }, item.he)),
    el('div', { class: 'opt-grid' }, buttons));
  const i = await waitForChoice(buttons);
  const ms = Date.now() - t0;
  const ok = opts[i] === answer;
  gap.textContent = answer;
  gap.classList.add('filled');
  buttons.forEach((b, k) => { b.disabled = true; if (opts[k] === answer) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
  const filled = sentence.replace('___', answer);
  await verdict(buttons[i], ok, {
    say: filled, slow: true,
    text: `${filled}\n${item.base} · ${item.past} · ${item.pp}\n${item.irregular ? 'פועל לא סדיר: צריך לזכור את הצורות' : 'פועל רגיל: מוסיפים סיומת'}`,
  });
  return { correct: ok, ms, variant: useParticiple ? 'pp' : 'past' };
}
