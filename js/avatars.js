// avatars.js — צבעי האווטארים ורכיב העיגול עם האות הראשונה.
import { el } from './ui.js';

export const AVATAR_COLORS = {
  violet: '#6C3BF5',
  pink: '#D93370',
  mint: '#0F8A6F',
  amber: '#D98200',
  sky: '#2D7FE8',
  orange: '#E5582A',
};
export const AVATAR_KEYS = Object.keys(AVATAR_COLORS);

/** צבע לפי מפתח. מפתח לא מוכר (למשל 'fox' מברירת המחדל במסד) מקבל צבע יציב לפי ה-id. */
export function avatarColor(avatar, id = '') {
  if (AVATAR_COLORS[avatar]) return AVATAR_COLORS[avatar];
  let h = 0;
  for (const ch of String(id || avatar)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[AVATAR_KEYS[h % AVATAR_KEYS.length]];
}

export function avatarNode(profile, size = 76) {
  return el('div', {
    class: 'avatar',
    style: {
      width: size + 'px',
      height: size + 'px',
      fontSize: Math.round(size * 0.42) + 'px',
      background: avatarColor(profile.avatar, profile.id),
    },
    'aria-hidden': 'true',
  }, (profile.display_name || '?').trim().charAt(0).toUpperCase());
}
