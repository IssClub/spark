// מבחן מיקום: משחק קצר שמוצא מאיפה להתחיל בכל מיומנות. בלי חשיפת נכון/לא נכון בזמן המבחן.
import { el, icons, speak, toast, friendlyError } from '../ui.js';
import { fx, createMascot } from '../fx/index.js';
import { getActiveProfile, overallLevel } from '../auth.js';
import { createPlacement, startLevelForAge } from '../engine.js';
import { savePlacement } from '../data.js';
import { loadContent } from '../content.js';
import { generatePlacementQuestions } from '../placement-gen.js';
import { SKILL_LABELS } from '../constants.js';

const wordImg = (id) => (id.includes('.') ? `content/img/${id}` : `content/img/${id}.svg`); // תמונות אמיתיות כוללות סיומת
const rand = Math.random;

export function placementScreen({ go }) {
  const profile = getActiveProfile();
  let aborted = false;
  const fill = el('i', { style: { width: '0%' } });
  const host = el('div', { class: 'session-host' });
  const setProgress = (f) => { fill.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; };
  const rate = overallLevel(profile.id) < 2 ? 0.75 : 0.85;
  const say = (t) => { if (!aborted) speak(t, { rate }); };

  const exit = () => {
    if (!window.confirm('לצאת מהמבחן? נתחיל אותו מההתחלה בפעם הבאה.')) return;
    aborted = true;
    go('home');
  };
  const node = el('div', { style: { display: 'flex', flexDirection: 'column', flex: 1 } },
    el('div', { class: 'session-head' },
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'יציאה', onclick: exit, html: icons.close() }),
      el('div', { class: 'bar thick mint', style: { flex: 1 } }, fill)),
    host);
  if (overallLevel(profile.id) === 1) node.dataset.beginner = '1';

  run().catch((e) => { if (!aborted) { console.error(e); toast(friendlyError(e), { error: true }); go('home'); } });
  return node;

  async function run() {
    const fixed = await (await fetch('content/placement.json')).json();
    // בנוסף לשאלות הקבועות: שאלות שנוצרות בכל מבחן מחדש מרשימת המילים, כדי שהמבחן לא יחזור על עצמו
    let generated = [];
    try { generated = generatePlacementQuestions({ words: (await loadContent()).byKind('word'), rng: rand }); } catch (e) { console.warn('placement: generated questions skipped', e); }
    const bank = [...fixed, ...generated];
    await intro();
    const age = new Date().getFullYear() - profile.birth_year;
    const test = createPlacement({ bank, startLevel: startLevelForAge(age), rng: rand });
    for (let q; (q = test.next()); ) {
      setProgress(test.progress());
      const correct = await ask(q);
      if (aborted) return;
      test.record(q, correct);
    }
    setProgress(1);
    await finish(test.result());
  }

  function intro() {
    return new Promise((resolve) => {
      const mascot = createMascot({ size: 130 });
      host.replaceChildren(el('div', { class: 'stage', style: { alignItems: 'center', textAlign: 'center', paddingTop: '16px' } },
        mascot.el,
        el('h1', { class: 'h1' }, `היי ${profile.display_name}, בוא נכיר!`),
        el('p', { class: 'muted', style: { fontSize: '17px', lineHeight: 1.5 } },
          'כמה שאלות קצרות, כמו משחק. אין תשובות "לא נכונות" באמת. רק מחפשים מאיפה כדאי להתחיל.'),
        el('p', { class: 'muted' }, 'אם לא יודעים, מנחשים. זה בסדר גמור!'),
        el('button', { class: 'btn btn-yellow lg', type: 'button', style: { marginTop: 'auto' }, onclick: () => { fx.tap(); resolve(); } }, 'יאללה!')));
    });
  }

  /** שאלה אחת: מחזיר האם התשובה נכונה. בלי לחשוף לילד, ממשיך אוטומטית. */
  function ask(q) {
    return new Promise((resolve) => {
      const opts = q.options.map((o, i) => {
        const isPic = typeof o === 'object';
        const b = el('button', { class: isPic ? 'pic-opt' : 'opt' + (String(o).length > 12 ? ' long' : ''), type: 'button', style: isPic ? {} : { unicodeBidi: 'plaintext' } },
          isPic ? el('img', { src: wordImg(o.img), alt: '' }) : o);
        b.addEventListener('click', () => {
          opts.forEach((x) => { x.disabled = true; });
          b.style.borderColor = 'var(--primary)';
          b.style.background = 'var(--lilac)';
          fx.tap();
          setTimeout(() => resolve(i === q.answer), 450);
        }, { once: true });
        return b;
      });
      const hasPics = q.options.some((o) => typeof o === 'object');
      host.replaceChildren(el('div', { class: 'stage', 'data-q': q.id },
        el('div', { class: 'eyebrow' }, SKILL_LABELS[q.skill]),
        el('h2', { class: 'h2' }, q.ask),
        q.passage && el('div', { class: 'card ltr', style: { textAlign: 'left', fontSize: '17px', lineHeight: 1.5 } }, q.passage),
        q.image && el('div', { class: 'pic-card' }, el('img', { src: wordImg(q.image), alt: '', width: 130, height: 130 })),
        q.prompt && el('div', { class: 'ltr', style: { fontSize: q.prompt.length < 12 ? '40px' : '22px', fontWeight: 700, textAlign: 'center' } }, q.prompt),
        q.say && el('button', { class: 'speak-btn', type: 'button', 'aria-label': 'השמע', onclick: () => say(q.say), html: icons.speaker(34) }),
        el('div', { class: hasPics ? 'pic-grid c3' : '', style: hasPics ? {} : { display: 'flex', flexDirection: 'column', gap: '12px', direction: 'ltr' } }, opts)));
      if (q.say) setTimeout(() => say(q.say), 350);
    });
  }

  async function finish(levels) {
    const mascot = createMascot({ size: 110, mood: 'cheer' });
    const rows = Object.entries(levels).map(([skill, level]) =>
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
        el('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '15px', fontWeight: 600 } },
          el('span', {}, SKILL_LABELS[skill]), el('span', { class: 'ltr', style: { color: 'var(--primary)' } }, level.toFixed(1))),
        el('div', { class: 'bar' }, el('i', { style: { width: Math.round((level / 6) * 100) + '%' } }))));
    const homeBtn = el('button', { class: 'btn btn-primary lg', type: 'button', disabled: true }, 'שומר...');
    const warn = el('div');
    const save = () => savePlacement(profile.id, levels).then(
      () => { warn.replaceChildren(); homeBtn.disabled = false; homeBtn.textContent = 'לתרגול הראשון'; homeBtn.onclick = () => go('home'); },
      () => {
        homeBtn.textContent = 'נסה לשמור שוב';
        homeBtn.disabled = false;
        homeBtn.onclick = () => { homeBtn.disabled = true; homeBtn.textContent = 'שומר...'; save(); };
        warn.replaceChildren(el('div', { class: 'fb bad' }, 'לא הצלחנו לשמור. בדוק את החיבור ונסה שוב.'));
      });
    host.replaceChildren(el('div', { class: 'stage', style: { paddingTop: '8px' } },
      mascot.el,
      el('h2', { class: 'h1' }, 'מצאתי בדיוק איפה להתחיל!'),
      el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '14px' } }, rows),
      warn,
      el('div', { style: { marginTop: 'auto' } }, homeBtn)));
    fx.win();
    mascot.jump();
    save();
  }
}
