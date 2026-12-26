// תפריט (⋮) במסך הבית: מה שהיה מפוזר בתחתית המסך הראשי.
import { el, icons } from '../ui.js';
import { getActiveProfile, clearActiveProfile, isChild } from '../auth.js';
import { isGuest, exitGuest } from '../guest.js';
import { APP_VERSION } from '../version.js';

export function menuScreen({ go }) {
  const me = getActiveProfile();
  const guest = isGuest();
  const row = (label, sub, onclick) => el('button', { class: 'menu-row', type: 'button', onclick },
    el('span', { class: 'menu-label' }, label), sub && el('span', { class: 'small muted' }, sub));
  return el('div', { class: 'screen', style: { gap: '12px' } },
    el('div', { class: 'top-row' },
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() }),
      el('h1', { class: 'h2', style: { flex: 1 } }, 'תפריט')),
    guest
      ? row('יציאה ממצב אורח', '', () => { exitGuest(); go('login'); })
      : !isChild() && row('החלפת פרופיל', '', () => { clearActiveProfile(); go('profiles'); }),
    !guest && row('שינוי אווטאר', 'בחירת דמות', () => go('avatarPick')),
    row('בחירת קול', 'קול ההקראה', () => go('voice')),
    !guest && row('איך זה עובד', 'הדרכה קצרה', () => go('onboarding', { flow: me.kind === 'parent' ? 'parent' : 'child', next: 'home' })),
    !guest && !isChild() && row('מסך הורה', 'דורש קוד הורה', () => go('parentGate')),
    el('div', { class: 'small muted', style: { marginTop: 'auto', textAlign: 'center', opacity: .7 } }, `גרסה ${APP_VERSION}`));
}
