// הצטרפות ילד בקישור הזמנה (?join=...): מחבר את המכשיר לפרופיל שההורה הכין.
import { el, icons, setBusy, friendlyError } from '../ui.js';
import { redeemInvite, signOut, session } from '../auth.js';

export function joinScreen({ go }, { token, hadSession }) {
  const error = el('p', { class: 'form-error', role: 'alert' });
  const btn = el('button', { class: 'btn btn-primary lg', type: 'button' }, 'בוא נתחיל');
  btn.onclick = async () => {
    error.textContent = '';
    setBusy(btn, true, 'מחבר...');
    try {
      if (hadSession) await signOut();
      await redeemInvite(token);
      history.replaceState(null, '', location.pathname);
      go('start');
    } catch (e) {
      error.textContent = friendlyError(e);
      setBusy(btn, false);
    }
  };
  return el('div', { class: 'screen center', style: { gap: '16px', textAlign: 'center' } },
    el('div', { class: 'brand' }, el('span', { html: icons.spark(30) }), 'Spark'),
    el('h1', { class: 'h1' }, 'ברוכים הבאים!'),
    el('p', { class: 'muted' }, 'ההורה הכין לך פרופיל לימוד באנגלית. לוחצים והולכים ישר לפרופיל שלך.'),
    hadSession && el('p', { class: 'note' }, 'במכשיר הזה מחובר כרגע חשבון אחר (של הורה). ההצטרפות תנתק אותו.'),
    btn, error,
    el('div', { class: 'card', style: { textAlign: 'right', width: '100%' } },
      el('b', {}, 'כדי שהאפליקציה תהיה על המסך הראשי'),
      el('p', { class: 'small muted', style: { margin: '6px 0 0' } }, 'באייפון (ב-Safari): כפתור השיתוף ← "הוסף למסך הבית".'),
      el('p', { class: 'small muted', style: { margin: '6px 0 0' } }, 'באנדרואיד (ב-Chrome): תפריט ⋮ ← "התקנת אפליקציה" או "הוספה למסך הבית".')));
}

/** מסך למכשיר שהחיבור שלו נותק על ידי ההורה. */
export function disconnectedScreen({ go }) {
  return el('div', { class: 'screen center', style: { gap: '16px', textAlign: 'center' } },
    el('div', { class: 'brand' }, el('span', { html: icons.spark(30) }), 'Spark'),
    el('h1', { class: 'h2' }, 'המכשיר הזה כבר לא מחובר'),
    el('p', { class: 'muted' }, 'בקש מההורה קישור חדש והיכנס דרכו.'),
    el('button', { class: 'btn btn-outline', type: 'button', onclick: async () => { await signOut(); history.replaceState(null, '', location.pathname); go('start'); } }, 'הבנתי'));
}
