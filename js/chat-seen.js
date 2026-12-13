// chat-seen.js — מתי כל שיחה נפתחה לאחרונה, במכשיר (localStorage), לספירת הודעות חדשות.
const k = (profileId) => `spark.chatSeen.${profileId}`;

export function getSeen(profileId) {
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(k(profileId))) || {}; } catch { /* ריק */ }
  if (seen.__init == null) { seen.__init = Date.now(); save(profileId, seen); } // הודעות קודמות לא נספרות כחדשות
  return seen;
}
function save(profileId, seen) { try { localStorage.setItem(k(profileId), JSON.stringify(seen)); } catch { /* מצב פרטי */ } }

/** key: 'family' או id של בן משפחה. */
export function markSeen(profileId, key) {
  const seen = getSeen(profileId);
  seen[key] = Date.now();
  save(profileId, seen);
}
