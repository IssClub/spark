// video-access.js — מי רשאי לראות איזה סרטון (לוגיקה טהורה, נבדקת ב-tests/video-access.test.mjs).
// כלל: ילד רואה סרטונים לפי הגיל שלו (ageMin). אחרי שעבר בהצלחה את כל מה שפתוח לו, מוצגים לו (נעולים) הסרטונים
// של קבוצת הגיל הבאה, ורק אישור של הורה (עם הסבר על התוכן) פותח אותם. סירוב מסתיר את הסרטון.

export const PASS_RATIO = 0.75; // "עבר בהצלחה": לפחות 75% נכונות

export const ageOf = (profile, now = new Date()) => now.getFullYear() - Number(profile?.birth_year || now.getFullYear());

/** results[yt] = { correct, total }. */
export const passed = (res) => !!res && res.total > 0 && res.correct / res.total >= PASS_RATIO;

/**
 * approvals[yt] = { status: 'approved' | 'rejected' }. level = רמת האנגלית של הילד (מספר, 1–6).
 * מחזיר { open, locked }:
 *   open   = מתאים לגיל (או שההורה אישר) וגם לרמה: עד רמה אחת מעל הרמה של הילד. כשהילד עבר בהצלחה את כל הפתוחים,
 *            נפתחת הרמה הבאה מבין הסרטונים המתאימים לגילו (בלי אישור הורה, כי הגיל מתאים)
 *   locked = קבוצת הגיל הבאה (ageMin הנמוך ביותר מבין שאר הסרטונים שלא נדחו), רק אחרי שעבר את כל הפתוחים,
 *            ורק סרטונים עד רמה אחת מעל הרמה שהגיע אליה. פתיחתם דורשת אישור הורה
 */
export function videoAccess({ videos, age, level = 1, results = {}, approvals = {} }) {
  const status = (v) => approvals[v.yt]?.status;
  const ageOk = videos.filter((v) => v.ageMin <= age || status(v) === 'approved');
  let cap = Math.floor(level) + 1;
  for (;;) {
    const openNow = ageOk.filter((v) => v.level <= cap);
    if (!openNow.every((v) => passed(results[v.yt]))) break;
    const above = ageOk.filter((v) => v.level > cap);
    if (!above.length) break;
    cap = Math.min(...above.map((v) => v.level));
  }
  const open = ageOk.filter((v) => v.level <= cap);
  const rest = videos.filter((v) => !ageOk.includes(v) && status(v) !== 'rejected');
  const allPassed = open.every((v) => passed(results[v.yt]));
  const nextBand = rest.length ? Math.min(...rest.map((v) => v.ageMin)) : null;
  const locked = allPassed && nextBand !== null ? rest.filter((v) => v.ageMin === nextBand && v.level <= cap + 1) : [];
  return { open, locked };
}

/** האם הילד רשאי לנגן את הסרטון עכשיו. */
export const canPlay = (video, access) => access.open.some((v) => v.yt === video.yt);
