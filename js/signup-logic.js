// signup-logic.js — בדיקת טופס ההרשמה (לוגיקה טהורה, נבדקת ב-tests/signup.test.mjs).
export const MIN_PASSWORD = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** מחזיר הודעת שגיאה בעברית, או '' אם הטופס תקין. */
export function validateSignup({ email, pass, pass2 }) {
  if (!EMAIL.test((email || '').trim())) return 'כתובת האימייל לא תקינה';
  if ((pass || '').length < MIN_PASSWORD) return `הסיסמה צריכה להיות לפחות ${MIN_PASSWORD} תווים`;
  if (pass !== pass2) return 'שתי הסיסמאות לא זהות';
  return '';
}

/** סיסמה חדשה (איפוס): הודעת שגיאה או ''. */
export function validatePassword(pass, pass2) {
  if ((pass || '').length < MIN_PASSWORD) return `הסיסמה צריכה להיות לפחות ${MIN_PASSWORD} תווים`;
  if (pass !== pass2) return 'שתי הסיסמאות לא זהות';
  return '';
}

/** קורא את הפרמטרים ש-Supabase מצמיד לכתובת אחרי לחיצה על קישור במייל (#access_token=...&type=recovery). */
export function parseAuthHash(hash) {
  const q = new URLSearchParams((hash || '').replace(/^#/, ''));
  return {
    type: q.get('type') || '',
    access_token: q.get('access_token') || '',
    refresh_token: q.get('refresh_token') || '',
    error: q.get('error_description') || q.get('error') || '',
  };
}
