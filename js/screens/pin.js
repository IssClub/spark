// מסך PIN: 4 ספרות, נבדק מול השרת (verify_profile_pin).
import { el, icons } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { rpc } from '../supabase.js';
import { setActiveProfile } from '../auth.js';
import { createPinPad } from '../pinpad.js';

export function pinScreen({ go }, { profile }) {
  const pad = createPinPad({
    onComplete: async (pin) => {
      const ok = await rpc('verify_profile_pin', { p_profile_id: profile.id, p_pin: pin });
      if (ok !== true) return false;
      setActiveProfile(profile.id);
      go('home');
      return true;
    },
  });
  const screen = el('div', { class: 'screen', style: { alignItems: 'center', gap: '20px' } },
    el('button', { class: 'icon-btn', style: { alignSelf: 'flex-start' }, 'aria-label': 'חזרה', onclick: () => go('profiles'), html: icons.back() }),
    avatarNode(profile, 84),
    el('h2', { class: 'h2', style: { textAlign: 'center' } }, `היי ${profile.display_name}, מה הקוד שלך?`),
    pad.dotsRow, pad.status, pad.keypad);
  pad.attach(screen);
  return screen;
}
