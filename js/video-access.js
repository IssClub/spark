// video-access.js — מי רשאי לראות איזה סרטון (לוגיקה טהורה, נבדקת ב-tests/video-access.test.mjs).
// כלל: ילד רואה סרטונים לפי הגיל שלו (ageMin). אחרי שעבר בהצלחה את כל מה שפתוח לו, מוצגים לו (נעולים) הסרטונים
// של קבוצת הגיל הבאה, ורק אישור של הורה (עם הסבר על התוכן) פותח אותם. סירוב מסתיר את הסרטון.

export const PASS_RATIO = 0.75; // "עבר בהצלחה": לפחות 75% נכונות

export const ageOf = (profile, now = new Date()) => now.getFullYear() - Number(profile?.birth_year || now.getFullYear());

/** results[yt] = { correct, total }. */
export const passed = (res) => !!res && res.total > 0 && res.correct / res.total >= PASS_RATIO;

/**
 * approvals[yt] = { status: 'approved' | 'rejected' }.
 * מחזיר { open, locked }:
 *   open   = בגיל, או שההורה אישר
 *   locked = קבוצת הגיל הבאה (ageMin הנמוך ביותר מבין שאר הסרטונים שלא נדחו), רק אחרי שהילד עבר את כל ה-open
 */
export function videoAccess({ videos, age, results = {}, approvals = {} }) {
  const status = (v) => approvals[v.yt]?.status;
  const open = videos.filter((v) => v.ageMin <= age || status(v) === 'approved');
  const rest = videos.filter((v) => !open.includes(v) && status(v) !== 'rejected');
  const allPassed = open.every((v) => passed(results[v.yt]));
  const nextBand = rest.length ? Math.min(...rest.map((v) => v.ageMin)) : null;
  const locked = allPassed && nextBand !== null ? rest.filter((v) => v.ageMin === nextBand) : [];
  return { open, locked };
}

/** האם הילד רשאי לנגן את הסרטון עכשיו. */
export const canPlay = (video, access) => access.open.some((v) => v.yt === video.yt);
