// הרשמת הורה חדש: אימייל וסיסמה, ואימות במייל. אחרי האימות נכנסים ויוצרים משפחה (מסך createFamily).
import { el, icons, field, setBusy, friendlyError } from '../ui.js';
import { signUp } from '../auth.js';
import { validateSignup, MIN_PASSWORD } from '../signup-logic.js';

export function signupScreen({ go }) {
  const email = el('input', { class: 'input ltr', type: 'email', autocomplete: 'username', inputmode: 'email', placeholder: 'name@example.com' });
  const pass = el('input', { class: 'input ltr', type: 'password', autocomplete: 'new-password' });
  const pass2 = el('input', { class: 'input ltr', type: 'password', autocomplete: 'new-password' });
  const error = el('p', { class: 'form-error', role: 'alert' });
  const submit = el('button', { class: 'btn btn-primary lg', type: 'submit' }, 'הרשמה');
  const root = el('div', { class: 'screen' });

  const onSubmit = async (ev) => {
    ev.preventDefault();
    error.textContent = validateSignup({ email: email.value, pass: pass.value, pass2: pass2.value });
    if (error.textContent) return;
    setBusy(submit, true, 'נרשם...');
    try {
      const r = await signUp(email.value.trim(), pass.value);
      if (r.exists) { error.textContent = 'האימייל הזה כבר רשום. נסה להתחבר'; setBusy(submit, false); return; }
      if (!r.needsConfirm) return go('start'); // האימות כבוי: נכנסים ישר
      done(email.value.trim());
    } catch (e) {
      error.textContent = friendlyError(e);
      setBusy(submit, false);
    }
  };

  const done = (address) => root.replaceChildren(
    el('div', { class: 'brand' }, el('span', { html: icons.spark(30) }), 'Spark'),
    el('h1', { class: 'h1' }, 'בדוק את המייל'),
    el('p', {}, `שלחנו קישור אימות ל-${address}. לוחצים עליו, ואז חוזרים לכאן ונכנסים עם האימייל והסיסמה.`),
    el('p', { class: 'small muted' }, 'לא הגיע? בדוק גם בתיקיית הספאם.'),
    el('button', { class: 'btn btn-primary lg', type: 'button', onclick: () => go('login') }, 'לכניסה'));

  root.append(
    el('div', { class: 'brand' }, el('span', { html: icons.spark(30) }), 'Spark'),
    el('h1', { class: 'h1' }, 'הרשמת הורה'),
    el('p', { class: 'muted' }, 'פותחים חשבון להורה, ואז מוסיפים את הילדים כפרופילים.'),
    el('form', { class: 'form', onsubmit: onSubmit, novalidate: true },
      field('אימייל', email),
      field('סיסמה', pass, `לפחות ${MIN_PASSWORD} תווים`),
      field('אימות סיסמה', pass2),
      error, submit),
    el('button', { class: 'link-btn', type: 'button', onclick: () => go('login') }, 'כבר יש לי חשבון'));
  return root;
}
