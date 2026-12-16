// profile-delete.js — מחיקת פרופיל מהמסך של ההורה: מי מותר למחוק, ואישור בהקלדת השם (לוגיקה טהורה).

/**
 * מחזיר { ok:true } או { ok:false, reason }.
 * profile: הפרופיל למחיקה; profiles: כל הפרופילים; userId: המשתמש המחובר; admin: האם מנהל המשפחה.
 */
export function canDeleteProfile({ profile, profiles, userId, admin }) {
  if (!admin) return { ok: false, reason: 'רק מנהל המשפחה יכול למחוק פרופיל' };
  if (profile.linked_user_id && profile.linked_user_id === userId) return { ok: false, reason: 'אי אפשר למחוק את הפרופיל של חשבון ההורה המחובר' };
  if (profile.kind === 'parent' && profiles.filter((p) => p.kind === 'parent').length <= 1) return { ok: false, reason: 'חייב להישאר לפחות פרופיל הורה אחד' };
  return { ok: true };
}

/** האישור: מקלידים את שם הפרופיל בדיוק (בלי רווחים בקצוות). */
export const nameMatches = (name, typed) => (typed || '').trim() === (name || '').trim() && !!(name || '').trim();
