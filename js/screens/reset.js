// שכחתי סיסמה: מסך בקשת קישור, ומסך הגדרת סיסמה חדשה (אחרי לחיצה על הקישור במייל).
import { el, icons, field, setBusy, friendlyError } from '../ui.js';
import { requestPasswordReset, setNewPassword } from '../auth.js';
import { validatePassword, MIN_PASSWORD } from '../signup-logic.js';

const brand = () => el('div', { class: 'brand' }, el('span', { html: icons.spark(30) }), 'Spark');

export function forgotScreen({ go }, params = {}) {
  const email = el('input', { class: 'input ltr', type: 'email', autocomplete: 'username', inputmode: 'email', placeholder: 'name@example.com' });
  const error = el('p', { class: 'form-error', role: 'alert' }, params.notice || '');
  const submit = el('button', { class: 'btn btn-primary lg', type: 'submit' }, 'שלח לי קישור');
  const root = el('div', { class: 'screen' });
  const onSubmit = async (ev) => {
    ev.preventDefault();
    error.textContent = '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) { error.textContent = 'כתובת האימייל לא תקינה'; return; }
    setBusy(submit, true, 'שולח...');
    try {
      await requestPasswordReset(email.value.trim());
      root.replaceChildren(brand(), el('h1', { class: 'h1' }, 'בדוק את המייל'),
        el('p', {}, 'אם הכתובת רשומה אצלנו, נשלח אליה קישור לבחירת סיסמה חדשה. בדוק גם בתיקיית הספאם.'),
        el('button', { class: 'btn btn-primary lg', type: 'button', onclick: () => go('login') }, 'חזרה לכניסה'));
    } catch (e) { error.textContent = friendlyError(e); setBusy(submit, false); }
  };
  root.append(brand(), el('h1', { class: 'h1' }, 'שכחתי סיסמה'),
    el('p', { class: 'muted' }, 'כתוב את האימייל של החשבון, ונשלח לך קישור לבחירת סיסמה חדשה.'),
    el('form', { class: 'form', onsubmit: onSubmit, novalidate: true }, field('אימייל', email), error, submit),
    el('button', { class: 'link-btn', type: 'button', onclick: () => go('login') }, 'חזרה לכניסה'));
  return root;
}

export function resetScreen({ go }) {
  const pass = el('input', { class: 'input ltr', type: 'password', autocomplete: 'new-password' });
  const pass2 = el('input', { class: 'input ltr', type: 'password', autocomplete: 'new-password' });
  const error = el('p', { class: 'form-error', role: 'alert' });
  const submit = el('button', { class: 'btn btn-primary lg', type: 'submit' }, 'שמירת סיסמה');
  const onSubmit = async (ev) => {
    ev.preventDefault();
    error.textContent = validatePassword(pass.value, pass2.value);
    if (error.textContent) return;
    setBusy(submit, true, 'שומר...');
    try { await setNewPassword(pass.value); go('start'); } catch (e) { error.textContent = friendlyError(e); setBusy(submit, false); }
  };
  return el('div', { class: 'screen' }, brand(), el('h1', { class: 'h1' }, 'סיסמה חדשה'),
    el('p', { class: 'muted' }, 'בחר סיסמה חדשה לחשבון.'),
    el('form', { class: 'form', onsubmit: onSubmit, novalidate: true },
      field('סיסמה חדשה', pass, `לפחות ${MIN_PASSWORD} תווים`), field('אימות סיסמה', pass2), error, submit));
}
