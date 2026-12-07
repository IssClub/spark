// session-ui.js — מסכי הסיום של הסשן: דירוג עצמי וסיכום.
import { el, icons } from './ui.js';
import { fx, createMascot } from './fx/index.js';
import { SKILL_LABELS } from './constants.js';

const RATINGS = [
  { id: 'easy', label: 'קל', sub: 'יכולתי גם משהו קשה יותר', dot: 'var(--mint)' },
  { id: 'ok', label: 'בסדר', sub: 'בדיוק ברמה שלי', dot: 'var(--primary)' },
  { id: 'hard', label: 'קשה', sub: 'היה לי מאתגר', dot: 'var(--pink)' },
];

/**
 * "איך היה התרגול?" — בוחרים דירוג, רואים הסבר שמתחשב גם בביצועים, ואז ממשיכים.
 * messageFor(rating) מחזיר את ההסבר. נפתר עם הדירוג שנבחר.
 */
export function rateScreen({ host, messageFor }) {
  return new Promise((resolve) => {
    let chosen = null;
    const msgBox = el('div');
    const mascot = createMascot({ size: 84 });
    const buttons = RATINGS.map((r) => {
      const b = el('button', { class: 'rate-btn', type: 'button', onclick: () => {
        chosen = r.id;
        fx.tap();
        buttons.forEach((x, i) => x.classList.toggle('on', RATINGS[i].id === chosen));
        msgBox.replaceChildren(
          el('div', { class: 'note' }, el('span', { html: icons.spark(26, '#6C3BF5'), style: { flex: 'none' } }), el('div', {}, messageFor(chosen))),
          el('button', { class: 'btn btn-primary lg', type: 'button', style: { marginTop: '16px' }, onclick: () => resolve(chosen) }, 'לסיכום'));
      } },
        el('span', { class: 'dot', style: { background: r.dot } }),
        el('span', { style: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' } },
          el('b', {}, r.label), el('span', { class: 'sub' }, r.sub)));
      return b;
    });
    host.replaceChildren(el('div', { class: 'stage', style: { paddingTop: '24px' } },
      mascot.el,
      el('h2', { class: 'h1', style: { fontSize: '26px' } }, 'איך היה התרגול?'),
      el('p', { class: 'muted' }, 'התשובה שלך עוזרת ל-Spark להתאים לך את הרמה'),
      el('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, buttons),
      msgBox));
  });
}

function countUp(node, to, prefix = '+') {
  const start = performance.now();
  const dur = 900;
  const tick = (now) => {
    const f = Math.min(1, (now - start) / dur);
    node.textContent = prefix + Math.round(to * (1 - Math.pow(1 - f, 3)));
    if (f < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * מסך סיכום. summary: { name, xp, correct, total, streak, reviewWords[], allCorrect, levelNotes[] }
 * saveState: Promise שנפתר כשהשמירה הסתיימה. onRetry מנסה לשמור שוב. נפתר כשלוחצים "חזרה לבית".
 */
export function summaryScreen({ host, summary, saving, onRetry }) {
  return new Promise((resolve) => {
    const xpNode = el('b', { class: 'ltr' }, '+0');
    const mascot = createMascot({ size: 96, mood: 'cheer' });
    const homeBtn = el('button', { class: 'btn btn-ghost', type: 'button', disabled: true }, 'שומר...');
    const warn = el('div');

    const setReady = () => { homeBtn.disabled = false; homeBtn.textContent = 'חזרה לבית'; homeBtn.onclick = () => resolve(); warn.replaceChildren(); };
    const doneBox = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } });
    const track = (p) => p.then((done) => {
      setReady();
      if (Array.isArray(done)) {
        doneBox.replaceChildren(...done.map((t) => el('div', { class: 'note' }, el('span', { html: icons.spark(24, '#0F8A6F'), style: { flex: 'none' } }),
          el('div', {}, `המשימה "${t}" הושלמה! קיבלת בונוס XP.`))));
        if (done.length) fx.win();
      }
    }).catch(() => {
      warn.replaceChildren(el('div', { class: 'fb bad' }, el('div', {}, 'לא הצלחנו לשמור את ההתקדמות. בדוק את החיבור ונסה שוב.'),
        el('button', { class: 'btn', type: 'button', onclick: () => { warn.replaceChildren(); homeBtn.textContent = 'שומר...'; track(onRetry()); } }, 'נסה שוב')));
      homeBtn.textContent = 'חזרה לבית בלי לשמור';
      homeBtn.disabled = false;
      homeBtn.onclick = () => resolve();
    });
    track(saving);

    const tile = (cls, valueNode, label) => el('div', { class: 'tile ' + cls }, valueNode, el('span', {}, label));
    host.replaceChildren(el('div', { class: 'stage', style: { paddingTop: '16px' } },
      mascot.el,
      el('h2', { class: 'h1' }, `כל הכבוד, ${summary.name}!`),
      el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' } },
        tile('lilac', xpNode, 'XP'),
        tile('mint', el('b', {}, `${summary.correct}/${summary.total}`), 'תשובות נכונות'),
        tile('flame', el('b', {}, String(summary.streak)), 'ימים ברצף')),
      ...summary.levelNotes.map((t) => el('div', { class: 'note' }, el('span', { html: icons.spark(24, '#6C3BF5'), style: { flex: 'none' } }), el('div', {}, t))),
      el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
        el('div', { style: { fontSize: '15px', fontWeight: 600 } }, summary.allCorrect ? 'הכול נכון! המילים יחזרו בעוד כמה ימים:' : 'מחר נחזור על:'),
        el('div', { class: 'chips-row' }, summary.reviewWords.map((w) => el('span', { class: 'chip-word' }, w)))),
      doneBox, warn,
      el('div', { style: { marginTop: 'auto' } }, homeBtn)));
    countUp(xpNode, summary.xp);
    fx.win();
    mascot.jump();
  });
}

export const levelNote = (skill, from, to) =>
  to > from
    ? `הרמה שלך ב${SKILL_LABELS[skill]} עלתה ל-${to.toFixed(1)}`
    : `נחזק קצת את ${SKILL_LABELS[skill]}, בלי לחץ. הרמה כרגע ${to.toFixed(1)}`;

/**
 * "רוצה עוד משחק אחד?" — הילד בוחר משחק מתוך כמה אפשרויות, או מדלג. נפתר עם האפשרות שנבחרה או null.
 * options: [{ activity: { he, icon }, items }]
 */
export function bonusScreen({ host, options, again = false }) {
  return new Promise((resolve) => {
    const mascot = createMascot({ size: 96, mood: 'cheer' });
    const cards = options.map((o) => el('button', { class: 'bonus-card', type: 'button', onclick: () => { fx.tap(); resolve(o); } },
      el('img', { src: `content/img/${o.activity.icon}.svg`, alt: '', width: 52, height: 52 }),
      el('span', {}, o.activity.he)));
    host.replaceChildren(el('div', { class: 'stage', style: { paddingTop: '8px' } },
      mascot.el,
      el('h2', { class: 'h1', style: { fontSize: '26px' } }, again ? 'עוד משחק?' : 'רוצה לשחק עוד משחק?'),
      el('p', { class: 'muted' }, again ? 'אפשר להמשיך לשחק כמה שרוצים, או לסיים.' : 'בחר משחק, ואפשר להמשיך לשחק כמה שרוצים. או לדלג ולסיים.'),
      el('div', { class: 'bonus-grid' }, cards),
      el('button', { class: 'btn btn-ghost', type: 'button', style: { marginTop: 'auto' }, onclick: () => resolve(null) }, again ? 'סיימתי, תודה' : 'לא, תודה. נסיים')));
    mascot.jump();
  });
}
