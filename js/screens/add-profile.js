// הוספת לומד חדש (מנהל בלבד): שם, שנת לידה, צבע, סוג, PIN.
import { el, icons, field, setBusy, friendlyError, toast } from '../ui.js';
import { avatarNode, AVATAR_CHARS } from '../avatars.js';
import { rpc } from '../supabase.js';
import { loadProfiles } from '../auth.js';

export function addProfileScreen({ go }) {
  const thisYear = new Date().getFullYear();
  let avatar = `c:${AVATAR_CHARS[Math.floor(Math.random() * AVATAR_CHARS.length)]}`;
  let kind = 'learner';

  const name = el('input', { class: 'input', maxlength: 30, placeholder: 'למשל: עמית' });
  const year = el('input', { class: 'input', inputmode: 'numeric', maxlength: 4, placeholder: `למשל ${thisYear - 9}` });
  const pin = el('input', { class: 'input', type: 'password', inputmode: 'numeric', maxlength: 4, autocomplete: 'off', placeholder: '4 ספרות' });
  const error = el('p', { class: 'form-error', role: 'alert' });
  const submit = el('button', { class: 'btn btn-primary lg', type: 'submit' }, 'הוספה');

  const swatches = AVATAR_CHARS.map((key) => {
    const b = el('button', {
      class: 'avatar-opt' + (`c:${key}` === avatar ? ' on' : ''), type: 'button', 'aria-label': key,
      onclick: () => { avatar = `c:${key}`; swatches.forEach((x) => x.classList.toggle('on', x === b)); },
    }, avatarNode({ avatar: `c:${key}`, display_name: key }, 52));
    return b;
  });

  const kindBtns = [['learner', 'ילד/ה'], ['parent', 'הורה שלומד']].map(([value, label]) => {
    const b = el('button', {
      type: 'button', class: value === kind ? 'on' : '',
      onclick: () => { kind = value; kindBtns.forEach((x) => x.classList.toggle('on', x === b)); },
    }, label);
    return b;
  });

  const onSubmit = async (ev) => {
    ev.preventDefault();
    error.textContent = '';
    const birth = Number(year.value);
    if (!name.value.trim()) { error.textContent = 'צריך שם'; return; }
    if (!Number.isInteger(birth) || birth < thisYear - 100 || birth > thisYear) { error.textContent = 'שנת לידה לא תקינה'; return; }
    if (!/^\d{4}$/.test(pin.value)) { error.textContent = 'הקוד חייב להיות בדיוק 4 ספרות'; return; }
    setBusy(submit, true, 'מוסיף...');
    try {
      await rpc('create_profile', {
        p_display_name: name.value.trim(),
        p_birth_year: birth,
        p_avatar: avatar,
        p_pin: pin.value,
        p_kind: kind,
      });
      await loadProfiles();
      toast('נוסף!');
      go('profiles');
    } catch (e) {
      error.textContent = friendlyError(e);
      setBusy(submit, false);
    }
  };

  return el('div', { class: 'screen' },
    el('button', { class: 'icon-btn', 'aria-label': 'חזרה', onclick: () => go('profiles'), html: icons.back() }),
    el('h1', { class: 'h1' }, 'הוספת לומד'),
    el('form', { class: 'form', onsubmit: onSubmit, novalidate: true },
      field('שם', name),
      field('שנת לידה', year, 'משמשת להתאמת העיצוב והשאלות הראשונות'),
      field('סוג', el('div', { class: 'seg' }, kindBtns)),
      field('אווטאר', el('div', { class: 'avatar-grid small' }, swatches)),
      field('קוד אישי', pin, 'ארבע ספרות. הלומד יזין אותו בכל כניסה'),
      error,
      submit,
    ),
  );
}
