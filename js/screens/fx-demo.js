// מסך בדיקה לשכבת החוויה (קמע, צלילים, אנימציות). נפתח ב-#fx-demo.
import { el, field } from '../ui.js';
import { fx, createMascot, isMuted, setMuted } from '../fx/index.js';

export function fxDemoScreen() {
  const mascot = createMascot({ size: 150 });
  let combo = 0;

  const say = el('div', { class: 'mascot-bubble' }, 'היי! אני Spark. בוא נשחק!');
  const options = ['cat', 'apple', 'sun', 'book'].map((w) => {
    const b = el('button', { class: 'opt ltr', onclick: () => answer(b, w === 'apple') }, w);
    return b;
  });
  const score = el('div', { class: 'small muted' }, 'נסה: התשובה הנכונה היא apple');

  function answer(btn, right) {
    if (right) {
      combo += 1;
      btn.classList.add('ok');
      fx.correct(btn, { combo });
      mascot.react('correct');
      say.textContent = combo >= 3 ? `וואו, ${combo} ברצף!` : 'יפה מאוד!';
      setTimeout(() => btn.classList.remove('ok'), 900);
    } else {
      combo = 0;
      btn.classList.add('bad');
      fx.wrong(btn);
      mascot.react('wrong');
      say.textContent = 'כמעט! נסה שוב, אתה יכול.';
      setTimeout(() => btn.classList.remove('bad'), 900);
    }
  }

  const mute = el('button', { class: 'btn btn-ghost', onclick: () => { setMuted(!isMuted()); mute.textContent = isMuted() ? 'צלילים כבויים' : 'צלילים פועלים'; fx.tap(); } },
    isMuted() ? 'צלילים כבויים' : 'צלילים פועלים');

  return el('div', { class: 'screen' },
    el('h1', { class: 'h2' }, 'בדיקת שכבת החוויה'),
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '14px' } }, mascot.el, say),
    el('div', { class: 'seg' },
      ['happy', 'cheer', 'oops', 'wow'].map((m) => el('button', { onclick: () => { mascot.setMood(m); if (m === 'cheer') mascot.jump(); } }, m))),
    el('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', direction: 'ltr' } }, options),
    score,
    el('button', { class: 'btn btn-yellow', onclick: (e) => { fx.xp(e.currentTarget, 10); } }, 'XP צף'),
    el('button', { class: 'btn btn-pink lg', onclick: () => { fx.win(); mascot.react('correct'); } }, 'חגיגת סיום'),
    el('button', { class: 'btn btn-primary', onclick: () => fx.levelUp() }, 'עליית רמה'),
    mute,
  );
}
