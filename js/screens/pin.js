// מסך PIN: 4 ספרות, נבדק מול השרת (verify_profile_pin).
import { el, icons, friendlyError } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { rpc } from '../supabase.js';
import { setActiveProfile } from '../auth.js';

export function pinScreen({ go }, { profile }) {
  let pin = '';
  let busy = false;

  const dots = [0, 1, 2, 3].map(() => el('div', { class: 'pin-dot' }));
  const dotsRow = el('div', { class: 'pin-dots', 'aria-label': 'הקוד שהוקלד' }, dots);
  const status = el('p', { class: 'form-error', role: 'alert', style: { textAlign: 'center' } });

  const keyNodes = [];
  const paint = () => dots.forEach((d, i) => d.classList.toggle('on', pin.length > i));
  const lock = (on) => keyNodes.forEach((k) => (k.disabled = on));

  async function press(k) {
    if (busy) return;
    status.textContent = '';
    if (k === 'del') { pin = pin.slice(0, -1); paint(); return; }
    if (pin.length >= 4) return;
    pin += k;
    paint();
    if (pin.length < 4) return;

    busy = true;
    lock(true);
    try {
      const ok = await rpc('verify_profile_pin', { p_profile_id: profile.id, p_pin: pin });
      if (ok === true) {
        setActiveProfile(profile.id);
        go('home');
        return;
      }
      status.textContent = 'קוד שגוי, נסה שוב';
      dotsRow.classList.remove('shake');
      void dotsRow.offsetWidth; // מאתחל את האנימציה
      dotsRow.classList.add('shake');
    } catch (e) {
      status.textContent = friendlyError(e);
    }
    pin = '';
    paint();
    busy = false;
    lock(false);
  }

  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  const keys = labels.map((k) => {
    if (k === '') return el('div');
    const node = el('button', { class: 'key' + (k === 'del' ? ' small' : ''), type: 'button', onclick: () => press(k) }, k === 'del' ? 'מחק' : k);
    keyNodes.push(node);
    return node;
  });

  // תמיכה במקלדת פיזית (מחשב). המאזין נמחק לבד כשהמסך יוצא מהדף.
  const onKey = (e) => {
    if (!screen.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
  };
  document.addEventListener('keydown', onKey);

  const screen = el('div', { class: 'screen', style: { alignItems: 'center', gap: '20px' } },
    el('button', { class: 'icon-btn', style: { alignSelf: 'flex-start' }, 'aria-label': 'חזרה', onclick: () => go('profiles'), html: icons.back() }),
    avatarNode(profile, 84),
    el('h2', { class: 'h2', style: { textAlign: 'center' } }, `היי ${profile.display_name}, מה הקוד שלך?`),
    dotsRow,
    status,
    el('div', { class: 'keypad' }, keys),
  );
  return screen;
}
