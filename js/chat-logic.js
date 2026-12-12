// chat-logic.js — כללי הצ'אט המשפחתי (לוגיקה טהורה, נבדקת ב-tests/chat.test.mjs).
// הצ'אט הוא לתרגול אנגלית: עברית נחסמת, אלא אם פתחו אותה בכוונה (כפתור נסתר), ולהורה מותרת תמיד.

export const MAX_LEN = 500;
export const HOLD_MS = 3000; // לחיצה ארוכה על האווטאר פותחת עברית להודעה אחת

const HEBREW = /[֐-׿]/;
export const hasHebrew = (text) => HEBREW.test(text || '');

/**
 * בודק הודעה לפני שליחה.
 * מחזיר { ok:true, body } או { ok:false, reason: 'empty' | 'long' | 'hebrew' }.
 */
export function checkOutgoing(text, { isParent = false, hebrewUnlocked = false } = {}) {
  const body = (text || '').trim();
  if (!body) return { ok: false, reason: 'empty' };
  if (body.length > MAX_LEN) return { ok: false, reason: 'long' };
  if (hasHebrew(body) && !isParent && !hebrewUnlocked) return { ok: false, reason: 'hebrew' };
  return { ok: true, body };
}

/** מיזוג רשימת הודעות חדשה לקיימת לפי id, מסודר מהישנה לחדשה. */
export function mergeMessages(oldList, newList) {
  const byId = new Map();
  for (const m of [...oldList, ...newList]) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
}

// ---------- תיקון עדין (LanguageTool) ----------
const SKIP_CATEGORIES = new Set(['STYLE', 'TYPOGRAPHY', 'REDUNDANCY', 'PUNCTUATION', 'WHITESPACE']);

/** משאיר רק תיקוני איות ודקדוק שיש להם הצעה (בלי סגנון וניקוד, כדי לא להציף ילדים). */
export function usefulMatches(matches) {
  return (matches || []).filter((m) => m.replacements?.length && !SKIP_CATEGORIES.has(m.rule?.category?.id) && m.rule?.id !== 'WHITESPACE_RULE');
}

/** מחיל את ההצעה הראשונה של כל התאמה (מהסוף להתחלה, בלי חפיפות). */
export function applySuggestions(text, matches) {
  let out = text;
  let limit = Infinity;
  for (const m of [...usefulMatches(matches)].sort((a, b) => b.offset - a.offset)) {
    if (m.offset + m.length > limit) continue;
    out = out.slice(0, m.offset) + m.replacements[0].value + out.slice(m.offset + m.length);
    limit = m.offset;
  }
  return out;
}

/** המחרוזת המתוקנת, או null אם אין מה לתקן. */
export function suggestionFor(text, matches) {
  const fixed = applySuggestions(text, matches);
  return fixed !== text ? fixed : null;
}

/** מקומות הטעויות בטקסט המקורי: [[offset, length], ...] ממוינים, בלי חפיפות (אורך 0 מורחב לתו אחד). */
export function errorSpans(text, matches) {
  const out = [];
  let end = -1;
  for (const m of [...usefulMatches(matches)].sort((a, b) => a.offset - b.offset)) {
    const len = Math.max(1, m.length);
    if (m.offset < end || m.offset >= text.length) continue;
    out.push([m.offset, Math.min(len, text.length - m.offset)]);
    end = m.offset + len;
  }
  return out;
}

/** מפצל טקסט לקטעים [{text, bad}] לפי spans (לסימון הטעויות). */
export function markSegments(text, spans = []) {
  const segs = [];
  let pos = 0;
  for (const [o, l] of spans) {
    if (o < pos || o > text.length) continue;
    if (o > pos) segs.push({ text: text.slice(pos, o), bad: false });
    segs.push({ text: text.slice(o, o + l), bad: true });
    pos = o + l;
  }
  if (pos < text.length) segs.push({ text: text.slice(pos), bad: false });
  return segs;
}
// ---------- הודעות שלא נקראו ----------
/**
 * כמה הודעות חדשות לפי שיחה: { family: n, [profileId]: n }.
 * seen: { [key]: ms } מתי נפתחה כל שיחה לאחרונה; __init = מתי התחלנו לעקוב (הודעות ישנות יותר לא נספרות).
 * נספרות רק הודעות מאחרים: לכל המשפחה, או פרטיות אליי.
 */
export function unreadByKey(messages, meId, seen = {}) {
  const out = {};
  for (const m of messages) {
    if (m.from_profile_id === meId) continue;
    if (m.to_profile_id && m.to_profile_id !== meId) continue;
    const key = m.to_profile_id ? m.from_profile_id : 'family';
    if (Date.parse(m.created_at) > (seen[key] ?? seen.__init ?? 0)) out[key] = (out[key] || 0) + 1;
  }
  return out;
}
export const totalUnread = (byKey) => Object.values(byKey).reduce((a, b) => a + b, 0);
