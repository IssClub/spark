// Read & Answer — קוראים קטע (אפשר גם להקשיב) ועונים על שאלות הבנה.
import { el, icons } from '../ui.js';
import { runQuiz, shuffle, waitForChoice } from './kit.js';

export async function play({ host, ctx, items }) {
  const questions = items.flatMap((p) => p.questions.map((q, i) => ({ key: `${p.key}#${i}`, passage: p, q })));
  const r = await runQuiz({ host, ctx, items: questions, ask, min: questions.length, max: questions.length });
  r.answers.forEach((a) => { a.key = a.key.split('#')[0]; });
  return r;
}

async function ask({ stage, item, ctx, verdict, t0 }) {
  const { q, passage } = item;
  const opts = shuffle([q.answer, ...q.wrong], ctx.rng);
  const buttons = opts.map((o) => el('button', { class: 'opt long ltr', type: 'button', style: { textAlign: 'left' } }, o));
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, `Read & Answer · ${passage.title}`),
    el('div', { class: 'card passage-card' },
      el('div', { style: { display: 'flex', justifyContent: 'flex-end', marginBottom: '6px' } },
        el('button', { class: 'icon-btn lilac', type: 'button', 'aria-label': 'הקרא', style: { width: '44px', height: '44px' }, onclick: () => ctx.speak(passage.text, { slow: true }), html: icons.speaker(22) })),
      passage.text),
    el('h3', { class: 'ltr', style: { fontSize: '20px', textAlign: 'left' } }, q.q),
    el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', direction: 'ltr' } }, buttons));
  const i = await waitForChoice(buttons);
  const ms = Date.now() - t0;
  const ok = opts[i] === q.answer;
  buttons.forEach((b, idx) => {
    b.disabled = true;
    if (opts[idx] === q.answer) b.classList.add('ok');
    else if (idx === i) b.classList.add('bad');
  });
  await verdict(buttons[i], ok, { text: ok ? q.answer : `התשובה הנכונה:\n${q.answer}` });
  return { correct: ok, ms };
}
