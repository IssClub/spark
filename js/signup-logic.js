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
