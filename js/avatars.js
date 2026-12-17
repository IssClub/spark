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

/** דמויות לבחירה (איורי Twemoji ב-content/img). נשמרות בפרופיל כ-"c:<שם>". */
export const AVATAR_CHARS = ['fox', 'panda', 'koala', 'lion', 'tiger', 'penguin', 'owl', 'frog', 'rabbit', 'bear',
  'monkey', 'elephant', 'giraffe', 'dolphin', 'octopus', 'turtle', 't_rex', 'dragon', 'robot', 'astronaut',
  'alien', 'superhero', 'wizard', 'fairy', 'mermaid', 'ghost', 'butterfly', 'shark', 'whale', 'cat'];
const TINTS = ['#EEE6FF', '#FFE3EA', '#DDF8F1', '#FFF2CC', '#E3F0FF', '#FFE8DC'];
export const charKey = (avatar) => (String(avatar || '').startsWith('c:') ? String(avatar).slice(2) : null);
export const charTint = (key) => TINTS[[...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % TINTS.length];

export function avatarNode(profile, size = 76) {
  const key = charKey(profile.avatar);
  if (key) {
    return el('div', { class: 'avatar', style: { width: size + 'px', height: size + 'px', background: charTint(key) }, 'aria-hidden': 'true' },
      el('img', { src: `content/img/${key}.svg`, alt: '', style: { width: Math.round(size * 0.72) + 'px', height: Math.round(size * 0.72) + 'px' } }));
  }
  return avatarLetter(profile, size);
}

function avatarLetter(profile, size) {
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
