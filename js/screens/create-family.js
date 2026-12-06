// כניסה ראשונה (אין עדיין משפחה): יוצרים משפחה ופרופיל למנהל.
import { el, icons, field, setBusy, friendlyError } from '../ui.js';
import { rpc } from '../supabase.js';
import { signOut } from '../auth.js';

export function createFamilyScreen({ go }) {
  const thisYear = new Date().getFullYear();
  const family = el('input', { class: 'input', maxlength: 60, placeholder: 'למשל: משפחת כהן' });
  const name = el('input', { class: 'input', maxlength: 30, placeholder: 'השם שלך' });
  const year = el('input', { class: 'input', inputmode: 'numeric', maxlength: 4, placeholder: 'למשל 1985' });
  const pin = el('input', { class: 'input', type: 'password', inputmode: 'numeric', maxlength: 4, autocomplete: 'off', placeholder: '4 ספרות' });
  const error = el('p', { class: 'form-error', role: 'alert' });
  const submit = el('button', { class: 'btn btn-primary lg', type: 'submit' }, 'יצירת המשפחה');

  const onSubmit = async (ev) => {
    ev.preventDefault();
    error.textContent = '';
    const birth = Number(year.value);
    if (!family.value.trim() || !name.value.trim()) { error.textContent = 'צריך למלא שם משפחה ושם'; return; }
    if (!Number.isInteger(birth) || birth < thisYear - 100 || birth > thisYear) { error.textContent = 'שנת לידה לא תקינה'; return; }
    if (!/^\d{4}$/.test(pin.value)) { error.textContent = 'הקוד חייב להיות בדיוק 4 ספרות'; return; }
    setBusy(submit, true, 'יוצר...');
    try {
      await rpc('create_family', {
        p_family_name: family.value.trim(),
        p_display_name: name.value.trim(),
        p_birth_year: birth,
        p_pin: pin.value,
      });
      go('start');
    } catch (e) {
      error.textContent = friendlyError(e);
      setBusy(submit, false);
    }
  };

  return el('div', { class: 'screen' },
    el('div', { class: 'brand' }, el('span', { html: icons.spark(30) }), 'Spark'),
    el('h1', { class: 'h1' }, 'ברוכים הבאים!'),
    el('p', { class: 'muted' }, 'נקים את המשפחה ואת הפרופיל שלך. אחר כך תוכל להוסיף את הילדים.'),
    el('form', { class: 'form', onsubmit: onSubmit, novalidate: true },
      field('שם המשפחה', family),
      field('השם שלך', name),
      field('שנת לידה', year),
      field('קוד אישי', pin, 'הקוד שתשתמש בו כדי להיכנס לפרופיל שלך'),
      error,
      submit,
    ),
    el('button', { class: 'link-btn', type: 'button', onclick: async () => { await signOut(); go('start'); } }, 'יציאה מהחשבון'),
  );
}
