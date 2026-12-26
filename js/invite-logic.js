// invite-logic.js — קישורי הזמנה לילדים (לוגיקה טהורה, נבדקת ב-tests/invite.test.mjs).
const TOKEN = /^[0-9a-f]{48}$/;

/** מקבל קוד גולמי או קישור מלא (עם ?join=...) ומחזיר את הקוד התקין, או null. */
export function parseInviteToken(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;
  let candidate = raw;
  const m = raw.match(/[?&#]join=([^&#\s]+)/i);
  if (m) candidate = decodeURIComponent(m[1]);
  candidate = candidate.toLowerCase().replace(/\s+/g, '');
  return TOKEN.test(candidate) ? candidate : null;
}

/** הקישור שההורה שולח: כתובת האפליקציה (בלי פרמטרים קודמים) + ?join=<קוד>. */
export function inviteLink(href, token) {
  const u = new URL(href);
  u.search = ''; u.hash = '';
  u.searchParams.set('join', token);
  return u.toString();
}
