// מסכי הדרכה למשתמש חדש: להורה אחרי ההרשמה (לפני יצירת המשפחה), ולילד בכניסה הראשונה. אפשר לדלג, ולראות שוב מהבית.
import { el, icons } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { session, getActiveProfile } from '../auth.js';
import { PARENT_STEPS, childSteps, FEATURES, TIPS, parentKey, childKey } from '../onboarding-logic.js';

const INK2 = '#5E5585';
const card = (...kids) => el('div', { class: 'onb-card' }, ...kids);
const num = (n, bg = '#6C3BF5') => el('span', { class: 'onb-num', style: { background: bg } }, String(n));
const pin = (color = '#2A1B4D') => el('div', { class: 'onb-pin' }, [0, 1, 2, 3].map(() => el('span', { style: { background: color } })));
const bar = (pct, color = '#6C3BF5') => el('div', { class: 'onb-bar' }, el('i', { style: { width: `${pct}%`, background: color } }));
const circle = (letter, color, size) => el('div', { class: 'avatar', style: { width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.42)}px`, background: color } }, letter);

function practiceCard() {
  return el('div', { class: 'onb-practice' },
    el('div', { class: 'onb-row between' }, el('b', {}, 'התרגול של היום'), el('span', { class: 'small' }, 'בערך 10 דקות')),
    ['חזרה על מילים מהימים האחרונים', 'מילים חדשות', 'משחק'].map((t, i) => el('div', { class: 'onb-row' }, num(i + 1, 'rgba(255,255,255,.25)'), el('span', {}, t))),
    el('div', { class: 'onb-go' }, 'בוא נתחיל'));
}

const ART = {
  logo: () => el('div', { class: 'onb-logo' },
    el('div', { class: 'onb-logo-disc' }, el('span', { html: icons.spark(86) }), el('b', {}, 'Spark')),
    el('span', { class: 'onb-sticker a' }, 'Aa'), el('span', { class: 'onb-sticker b' }, 'hello')),
  practice: practiceCard,
  family: () => el('div', { class: 'onb-family' },
    card(el('b', {}, 'חשבון הורה'), el('span', { class: 'small', style: { color: INK2 } }, 'אימייל וסיסמה, פעם אחת בכל מכשיר')),
    el('div', { class: 'onb-line v' }), el('div', { class: 'onb-line h' }),
    el('div', { class: 'onb-people' }, [['א', '#5B8DEF', 'אבא'], ['א', '#D93370', 'אמא'], ['ד', '#E8602C', 'דני']].map(([l, c, n]) =>
      el('div', { class: 'onb-person' }, circle(l, c, 54), el('b', {}, n), pin(INK2)))),
    el('div', { class: 'small', style: { color: INK2, textAlign: 'center' } }, 'לכל אחד פרופיל משלו וקוד אישי בן 4 ספרות')),
  addChild: () => el('div', { class: 'onb-add' },
    el('span', { class: 'pos-chip' }, 'מסך הורה ← הוספת לומד'),
    card(el('b', { style: { fontSize: '20px' } }, 'לומד חדש'),
      [['שם', 'דני'], ['שנת לידה', '2016'], ['קוד אישי', '●●●●']].map(([a, b]) => el('div', { class: 'onb-field' }, el('span', {}, a), el('div', {}, b))),
      el('div', { class: 'onb-btn' }, 'הוספה'))),
  features: () => el('div', { class: 'onb-grid' }, FEATURES.map(([icon, t, s]) =>
    card(el('img', { src: `content/img/${icon}.svg`, alt: '', width: 44, height: 44 }), el('b', {}, t), el('span', { class: 'small', style: { color: INK2 } }, s)))),
  tips: () => el('div', { class: 'onb-tips' }, TIPS.map(([t, s], i) =>
    card(el('div', { class: 'onb-row' }, num(i + 1), el('div', {}, el('b', {}, t), el('div', { class: 'small', style: { color: INK2 } }, s)))))),
  hello: () => el('div', { class: 'onb-hello' }, avatarNode(getActiveProfile() || { display_name: '?' }, 150),
    el('span', { class: 'small', style: { color: INK2 } }, 'הקוד האישי שלך'), pin()),
  progress: () => el('div', { class: 'onb-tips' },
    card(el('div', { class: 'onb-row between' }, el('b', {}, 'דרגה 1'), el('span', { dir: 'ltr', style: { color: INK2 } }, '120 / 500 XP')), bar(24)),
    card(el('div', { class: 'onb-row' }, el('span', { class: 'onb-streak' }, '3'), el('b', {}, 'ימים ברצף'))),
    card(el('div', { class: 'onb-row between' }, el('b', {}, 'המטרה של המשפחה השבוע'), el('span', { dir: 'ltr', style: { color: INK2 } }, '212 / 500')), bar(42, '#0F8A6F'),
      el('span', { class: 'small', style: { color: INK2 } }, 'עוד 288 תשובות נכונות ביחד'))),
  chat: () => card(el('b', {}, 'צ\'אט משפחתי'),
    el('div', { class: 'onb-bub pc', dir: 'ltr' }, 'What\'s up?'), el('div', { class: 'onb-bub me', dir: 'ltr' }, 'I went to the park'),
    el('div', { class: 'small', dir: 'ltr', style: { color: INK2 } }, 'suggestion: I went to the park')),
};

/** params: { flow: 'parent' | 'child', next: שם המסך אחרי הסיום }. */
export function onboardingScreen({ go }, params = {}) {
  const child = params.flow === 'child';
  const me = getActiveProfile();
  const steps = child ? childSteps(me?.display_name || '') : PARENT_STEPS;
  const next = params.next || (child ? 'home' : 'createFamily');
  let i = 0;
  const root = el('div', { class: 'screen onb' });

  const finish = () => {
    try { localStorage.setItem(child ? childKey(me?.id) : parentKey(session.user?.id), '1'); } catch { /* מצב פרטי */ }
    go(next);
  };
  const show = () => {
    const s = steps[i];
    const last = i === steps.length - 1;
    root.replaceChildren(
      el('div', { class: 'onb-top' },
        el('div', { class: 'onb-dots' }, steps.map((_, k) => el('span', { class: k === i ? 'on' : '' }))),
        !last && el('button', { class: 'link-btn', type: 'button', onclick: finish }, 'דלג')),
      el('div', { class: 'onb-art' }, ART[s.art]()),
      el('div', { class: 'onb-text' }, el('h1', { class: 'h1' }, s.title), el('p', { class: 'muted' }, s.body)),
      el('button', { class: 'btn btn-primary lg', type: 'button', onclick: () => (last ? finish() : (i += 1, show())) }, s.next || 'הבא'));
  };
  show();
  return root;
}
