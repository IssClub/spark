// Grammar — משלימים את המשפט (אחרי שיעור קצר). כל פריט הוא שיעור עם כמה תרגילים.
import { el } from '../ui.js';
import { runQuiz, shuffle, waitForChoice } from './kit.js';

export async function play({ host, ctx, items }) {
  // כל תרגיל הופך לשאלה נפרדת. המפתח מסומן #, ובסוף מוחזר למפתח של השיעור.
  const questions = items.flatMap((lesson) =>
    shuffle(lesson.exercises, ctx.rng).slice(0, 4).map((ex, i) => ({ key: `${lesson.key}#${i}`, lesson, ex })));
  const r = await runQuiz({ host, ctx, items: questions, ask, min: questions.length, max: questions.length });
  r.answers.forEach((a) => { a.key = a.key.split('#')[0]; });
  return r;
}

async function ask({ stage, item, ctx, verdict, t0 }) {
  const { ex, lesson } = item;
  const opts = shuffle([ex.answer, ...ex.wrong], ctx.rng);
  const buttons = opts.map((o) => el('button', { class: 'opt ltr', type: 'button' }, o));
  const [before, after] = ex.q.split('___');
  const gap = el('span', { class: 'gap' }, ' ');
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, `Grammar · ${lesson.title}`),
    el('h2', { class: 'h2' }, 'מה מתאים כאן?'),
    el('div', { class: 'card big cloze' }, before, gap, after),
    el('div', { class: 'opt-grid' }, buttons));
  const i = await waitForChoice(buttons);
  const ms = Date.now() - t0;
  const ok = opts[i] === ex.answer;
  gap.textContent = ex.answer;
  gap.classList.add('filled');
  buttons.forEach((b, idx) => {
    b.disabled = true;
    if (opts[idx] === ex.answer) b.classList.add('ok');
    else if (idx === i) b.classList.add('bad');
  });
  await verdict(buttons[i], ok, { say: ex.q.replace('___', ex.answer).replace(/\s*\(.*?\)/, ''), slow: true, text: ex.why });
  return { correct: ok, ms };
}
