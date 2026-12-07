// Memory — מוצאים זוגות: מילה באנגלית מול תמונה (או תרגום, אם אין תמונה).
import { el, icons } from '../ui.js';
import { fx } from '../fx/index.js';
import { makeVerdict, shuffle } from './kit.js';

export async function play({ host, ctx, items }) {
  const stage = el('div', { class: 'stage' });
  host.replaceChildren(stage);
  const pairs = items.slice(0, 6);
  const cards = shuffle(pairs.flatMap((it, pair) => [{ pair, side: 'en', it }, { pair, side: 'other', it }]), ctx.rng);
  const misses = pairs.map(() => 0);
  const t0 = Date.now();

  const faces = cards.map((c) => {
    const back = c.side === 'en'
      ? el('span', { class: 'mem-word ltr' }, c.it.en)
      : c.it.img ? el('img', { src: c.it.img, alt: '', width: 56, height: 56 }) : el('span', { class: 'mem-word' }, c.it.he);
    const btn = el('button', { class: 'mem-card', type: 'button', 'aria-label': 'קלף' },
      el('span', { class: 'mem-front', html: icons.spark(30, '#C2B0F2') }), el('span', { class: 'mem-back' }, back));
    return btn;
  });
  stage.append(
    el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, 'Memory'),
    el('h2', { class: 'h2' }, 'מצא את הזוגות'),
    el('p', { class: 'muted small' }, 'כל מילה באנגלית מתאימה לתמונה או לתרגום שלה'),
    el('div', { class: 'mem-grid' }, faces));

  let open = [];
  let busy = false;
  let found = 0;
  await new Promise((resolve) => {
    faces.forEach((btn, i) => btn.addEventListener('click', () => {
      const c = cards[i];
      if (busy || c.done || open.includes(i)) return;
      btn.classList.add('up');
      fx.tap();
      if (c.side === 'en') ctx.speak(c.it.en);
      open.push(i);
      if (open.length < 2) return;
      const [a, b] = open;
      busy = true;
      if (cards[a].pair === cards[b].pair) {
        [a, b].forEach((k) => { cards[k].done = true; faces[k].classList.add('done'); });
        ctx.state.combo += 1;
        fx.correct(faces[b], { combo: ctx.state.combo });
        ctx.speak(cards[a].it.en, { delay: 600 });
        found += 1;
        ctx.setProgress(found / pairs.length);
        open = [];
        busy = false;
        if (found === pairs.length) resolve();
      } else {
        misses[cards[a].pair] += 1; misses[cards[b].pair] += 1;
        ctx.state.combo = 0;
        fx.wrong(faces[b]);
        setTimeout(() => { faces[a].classList.remove('up'); faces[b].classList.remove('up'); open = []; busy = false; }, 900);
      }
    }));
  });

  const total = Date.now() - t0;
  const answers = pairs.map((it, i) => ({ key: it.key, correct: misses[i] <= 1, ms: Math.round(total / pairs.length) }));
  const correct = answers.filter((a) => a.correct).length;
  const mistakes = misses.reduce((n, m) => n + m, 0) / 2;
  await makeVerdict(stage, ctx)(faces[0], true, {
    text: mistakes === 0 ? 'מצאת את כל הזוגות בלי טעויות!' : `מצאת את כל הזוגות! היו ${Math.round(mistakes)} ניסיונות שלא הצליחו.`,
  });
  return { total: answers.length, correct, avgMs: Math.round(total / pairs.length), answers };
}
