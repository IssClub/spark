// בחירת אווטאר: דמויות לבחירה, שמורות בפרופיל. נפתח מהתפריט ומלחיצה על האווטאר במסך הבית.
import { el, icons, toast, friendlyError } from '../ui.js';
import { getActiveProfile } from '../auth.js';
import { avatarNode, AVATAR_CHARS, charKey } from '../avatars.js';
import { setAvatar } from '../data.js';

export function avatarPickScreen({ go }) {
  const me = getActiveProfile();
  const current = charKey(me.avatar);
  const grid = el('div', { class: 'avatar-grid' }, AVATAR_CHARS.map((key) => {
    const b = el('button', { class: 'avatar-opt' + (key === current ? ' on' : ''), type: 'button', 'aria-label': key, onclick: async () => {
      try { await setAvatar(me.id, `c:${key}`); toast('האווטאר עודכן'); go('home'); } catch (e) { toast(friendlyError(e), { error: true }); }
    } }, avatarNode({ avatar: `c:${key}`, display_name: key }, 62));
    return b;
  }));
  return el('div', { class: 'screen', style: { gap: '12px' } },
    el('div', { class: 'top-row' },
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() }),
      el('h1', { class: 'h2', style: { flex: 1 } }, 'בחירת אווטאר')),
    el('div', { style: { alignSelf: 'center' } }, avatarNode(me, 84)),
    el('p', { class: 'muted', style: { textAlign: 'center', margin: 0 } }, 'בחר דמות שתייצג אותך'),
    grid);
}
