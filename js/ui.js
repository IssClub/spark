// ui.js — עזרים משותפים לכל המסכים: בניית אלמנטים, אייקונים, הודעות, הקראה.

import { selectedVoice } from './voice.js';

const appRoot = () => document.getElementById('app');

/** יוצר אלמנט: el('div', {class:'card', onclick: fn}, 'טקסט', ילד...) */
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value == null) continue;
    if (key === 'class') node.className = value;
    else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key === 'html') node.innerHTML = value; // רק לתוכן מהקוד שלנו (אייקונים), לא מהמשתמש
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** מחליף את תוכן האפליקציה במסך חדש. */
export function render(screenNode, { beginner = false } = {}) {
  const root = appRoot();
  // מסך יכול לסמן את עצמו כ"מתחילים" (רקע ירוק) עם data-beginner="1"
  root.classList.toggle('beginner', beginner || screenNode.dataset?.beginner === '1');
  root.replaceChildren(screenNode);
  window.scrollTo(0, 0);
}

/** מסך טעינה פשוט. */
export function loadingScreen(text = 'רגע...') {
  return el('div', { class: 'screen center' }, el('div', { class: 'spinner' }), el('p', { class: 'muted' }, text));
}

let toastTimer;
export function toast(message, { error = false, ms = 3000 } = {}) {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const node = el('div', { class: 'toast' + (error ? ' error' : ''), role: 'status' }, message);
  document.body.append(node);
  toastTimer = setTimeout(() => node.remove(), ms);
}

// ---------- אייקונים (SVG, בלי אימוג'י) ----------
const svg = (size, body, extra = '') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${body}</svg>`;

export const icons = {
  spark: (size = 24, color = '#D93370') =>
    svg(size, `<path d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z" fill="${color}"/>`),
  flame: (size = 20, color = '#F59F00') =>
    svg(size, `<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-5 0-9z" fill="${color}"/>`),
  play: (size = 24) =>
    svg(size, `<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/>`),
  speaker: (size = 24) =>
    svg(size, `<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>`),
  close: (size = 20) =>
    svg(size, `<path d="M6 6l12 12M18 6L6 18" stroke="#2A1B4D" stroke-width="2.2" stroke-linecap="round"/>`),
  // חץ "חזרה" בכיוון RTL (מצביע ימינה)
  back: (size = 22) =>
    svg(size, `<path d="M9 6l6 6-6 6" stroke="#2A1B4D" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  plus: (size = 40, color = '#6B6290') =>
    svg(size, `<path d="M12 5v14M5 12h14" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`),
};

// ---------- הקראה (Web Speech API) ----------
/**
 * מקריא טקסט באנגלית. rate: 0.85 רגיל, 0.75 למתחילים. לעולם לא זורק שגיאה.
 * "A|A is for apple": חלקים מופרדים ב-| מוקראים בזה אחר זה, עם הפסקה קצרה ביניהם (gap במילישניות).
 */
let hintShown = false;
let seqToken = 0; // הקראה חדשה מבטלת רצף שמתנגן
export function speak(text, { rate = 0.85, gap = 850 } = {}) {
  const parts = String(text).split('|').map((x) => x.trim()).filter(Boolean);
  const token = ++seqToken;
  const play = (i) => {
    if (token !== seqToken || i >= parts.length) return;
    speakOne(parts[i], rate, () => { if (i + 1 < parts.length) setTimeout(() => play(i + 1), gap); });
  };
  play(0);
}

function speakOne(text, rate, onDone) {
  let finished = false;
  const done = () => { if (finished) return; finished = true; onDone?.(); };
  try {
    const synth = window.speechSynthesis;
    if (!synth) return done();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = rate;
    u.pitch = 1.05; // מעט חם וידידותי יותר
    const voice = selectedVoice();
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    window.__sparkUtterance = u; // שומרים הפניה: בלי זה Safari עלול לאסוף את ההקראה ולהשתיק אותה
    let started = false;
    u.onstart = () => { started = true; };
    u.onend = done;
    u.onerror = done;
    const go = () => {
      try { synth.resume(); synth.speak(u); } catch (e) { done(); }
      // אם onend לא מגיע (קורה בחלק מהמכשירים), ממשיכים לפי אורך משוער
      setTimeout(done, 1500 + text.length * 110 / rate);
      // אם אחרי רגע לא התחילה הקראה, נותנים רמז (פעם אחת): לרוב מצב שקט או עוצמת קול
      setTimeout(() => {
        if (!started && !synth.speaking && !hintShown) { hintShown = true; toast('לא נשמע קול? בדוק שמצב שקט כבוי ושהעוצמה למעלה'); }
      }, 2200);
    };
    // באייפון, cancel ו-speak ברצף משתיקים את ההקראה החדשה (למשל לחיצה על כפתור שמע בזמן הקראה אוטומטית).
    // לכן מבטלים רק אם משהו מוקרא כרגע, ומחכים רגע לפני ההקראה החדשה.
    if (synth.speaking || synth.pending) { synth.cancel(); setTimeout(go, 120); } else go();
  } catch (e) {
    done(); /* אין הקראה במכשיר הזה — ממשיכים בשקט */
  }
}

// ---------- עזרי טפסים ----------
/** שדה עם תווית: field('שם', inputNode) */
export function field(label, input, hint) {
  return el('div', { class: 'field' }, el('label', {}, label), input, hint && el('div', { class: 'hint' }, hint));
}

/** מצב "עסוק" לכפתור בזמן פעולה אסינכרונית. מחזיר פונקציה שמחזירה את המצב. */
export function setBusy(button, busy, busyText) {
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = busyText || 'רגע...';
    button.disabled = true;
  } else {
    button.textContent = button.dataset.label || button.textContent;
    button.disabled = false;
  }
}

/** הופך שגיאה טכנית להודעה בעברית שאפשר להציג. */
export function friendlyError(e) {
  const msg = String(e?.message || e || '');
  if (/invalid login credentials/i.test(msg)) return 'אימייל או סיסמה שגויים';
  if (/invalid or expired invite/i.test(msg)) return 'הקישור לא תקף, כבר נוצל או שפג תוקפו. בקש מההורה קישור חדש';
  if (/anonymous sign-?ins? (are )?disabled/i.test(msg)) return 'ההצטרפות בקישור עוד לא פתוחה. פנה למנהל';
  if (/user already belongs to a family/i.test(msg)) return 'המכשיר הזה כבר מחובר. התנתק קודם ונסה שוב';
  if (/email not confirmed/i.test(msg)) return 'האימייל עוד לא אומת. בדוק את המייל ולחץ על הקישור';
  if (/user already registered/i.test(msg)) return 'האימייל הזה כבר רשום. נסה להתחבר';
  if (/signups? (are )?(not allowed|disabled)/i.test(msg)) return 'ההרשמה עוד לא פתוחה. פנה למנהל';
  if (/same password|different from the old/i.test(msg)) return 'הסיסמה החדשה זהה לישנה. בחר סיסמה אחרת';
  if (/otp_expired|expired|invalid.*(token|link)/i.test(msg)) return 'הקישור פג תוקף או כבר נוצל. בקש קישור חדש';
  if (/rate limit|too many requests|over_email_send_rate_limit/i.test(msg)) return 'נשלחו יותר מדי בקשות. נסה שוב בעוד שעה';
  if (/password should be|weak password/i.test(msg)) return 'הסיסמה חלשה מדי. נסה סיסמה ארוכה יותר';
  if (/only the family admin/i.test(msg)) return 'רק מנהל המשפחה יכול לעשות את זה';
  if (/already belongs to a family/i.test(msg)) return 'המשתמש הזה כבר שייך למשפחה';
  if (/pin must be/i.test(msg)) return 'הקוד חייב להיות בדיוק 4 ספרות';
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return 'אין חיבור לאינטרנט. בדוק את החיבור ונסה שוב';
  return 'משהו השתבש. נסה שוב';
}
