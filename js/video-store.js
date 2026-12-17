// video-store.js — תוצאות ואישורי הורה לסרטונים, לכל פרופיל, במכשיר (localStorage).
// הערה: האישור נשמר במכשיר. במכשיר אחר ההורה יצטרך לאשר שוב (ברירת מחדל שמרנית).
const key = (kind, profileId) => `spark.video.${kind}.${profileId}`;
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* מצב פרטי */ } };

export const loadResults = (profileId) => read(key('results', profileId));
export const loadApprovals = (profileId) => read(key('approvals', profileId));

/** שומר את התוצאה הטובה ביותר (לפי אחוז הצלחה). */
export function saveResult(profileId, yt, correct, total) {
  const all = loadResults(profileId);
  const old = all[yt];
  if (!old || correct / total >= old.correct / old.total) all[yt] = { correct, total, at: new Date().toISOString() };
  write(key('results', profileId), all);
}

/** status: 'approved' | 'rejected'. */
export function setApproval(profileId, yt, status) {
  const all = loadApprovals(profileId);
  all[yt] = { status, at: new Date().toISOString() };
  write(key('approvals', profileId), all);
}

/** סיבובי שאלות שהושלמו: { [yt]: { done: מספר, seen: [אינדקסי שאלות שנשאלו] } }. */
export const loadRounds = (profileId) => read(key('rounds', profileId));

export function recordRound(profileId, yt, indexes) {
  const all = loadRounds(profileId);
  const old = all[yt] || { done: 0, seen: [] };
  all[yt] = { done: old.done + 1, seen: [...new Set([...old.seen, ...indexes])] };
  write(key('rounds', profileId), all);
}
