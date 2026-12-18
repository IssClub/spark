// outbox.js — תור שליחה במכשיר לתוצאות תרגול שעוד לא נשמרו בשרת (תקלה, עומס, אין אינטרנט).
// כל סשן נשמר כאן לפני השליחה ונמחק רק אחרי ששמירתו הושלמה. בפתיחה הבאה של האפליקציה (או כשהחיבור חוזר) שולחים מחדש.
// לוגיקה טהורה עם storage שמוזרק, נבדקת ב-tests/outbox.test.mjs.
export const MAX_ITEMS = 30;
export const MAX_ATTEMPTS = 10;

export const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function createOutbox(storage, key = 'spark.outbox') {
  const read = () => { try { return JSON.parse(storage?.getItem(key) || '[]'); } catch { return []; } };
  const write = (list) => { try { storage?.setItem(key, JSON.stringify(list)); } catch { /* מצב פרטי או מלא */ } };
  return {
    list: read,
    /** מוסיף או מעדכן (לפי outboxId). שומר עד MAX_ITEMS אחרונים. */
    put(payload) { const rest = read().filter((x) => x.outboxId !== payload.outboxId); rest.push(payload); write(rest.slice(-MAX_ITEMS)); },
    remove(id) { write(read().filter((x) => x.outboxId !== id)); },
  };
}

/** מה לשלוח עכשיו: רק של המשפחה הנוכחית, בלי מה שכבר בשליחה, מהישן לחדש. */
export const pending = (list, familyId, inflight) =>
  list.filter((p) => p.familyId === familyId && !inflight.has(p.outboxId)).sort((a, b) => (a.queuedAt || 0) - (b.queuedAt || 0));
