// מסך כניסה: אימייל וסיסמה של ההורה (פעם אחת בכל מכשיר).
import { el, icons, field, setBusy, friendlyError } from '../ui.js';
import { signIn } from '../auth.js';

export function loginScreen({ go }) {
  const email = el('input', { class: 'input ltr', type: 'email', autocomplete: 'username', inputmode: 'email', placeholder: 'name@example.com' });
  const pass = el('input', { class: 'input ltr', type: 'password', autocomplete: 'current-password' });
  const error = el('p', { class: 'form-error', role: 'alert' });
  const submit = el('button', { class: 'btn btn-primary lg', type: 'submit' }, 'כניסה');

  const onSubmit = async (ev) => {
    ev.preventDefault();
    error.textContent = '';
    if (!email.value.trim() || !pass.value) { error.textContent = 'צריך למלא אימייל וסיסמה'; return; }
    setBusy(submit, true, 'נכנס...');
    try {
      await signIn(email.value.trim(), pass.value);
      go('start');
    } catch (e) {
      error.textContent = friendlyError(e);
      setBusy(submit, false);
    }
  };

  return el('div', { class: 'screen' },
    el('div', { class: 'brand' }, el('span', { html: icons.spark(30) }), 'Spark'),
    el('h1', { class: 'h1' }, 'כניסת הורה'),
    el('p', { class: 'muted' }, 'מתחברים פעם אחת בכל מכשיר. אחר כך כל אחד נכנס עם הקוד שלו.'),
    el('form', { class: 'form', onsubmit: onSubmit, novalidate: true },
      field('אימייל', email),
      field('סיסמה', pass),
      error,
      submit,
    ),
    el('button', { class: 'link-btn', type: 'button', style: { alignSelf: 'center' }, onclick: () => go('signup') }, 'הורה חדש? הרשמה'),
    el('button', { class: 'link-btn', type: 'button', style: { alignSelf: 'center' }, onclick: () => go('forgot') }, 'שכחתי סיסמה'),
    el('div', { class: 'divider small muted', style: { textAlign: 'center', marginTop: '8px' } }, 'או'),
    el('button', { class: 'btn btn-outline', type: 'button', onclick: () => go('guestStart') }, 'נסה בלי להירשם'),
    el('p', { class: 'small muted', style: { textAlign: 'center' } }, 'מצב אורח: אפשר לנסות את המבחן והתרגול. שום דבר לא נשמר.'),
  );
}
