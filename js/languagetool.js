// languagetool.js — בדיקת איות ודקדוק באנגלית דרך ה-API הציבורי של LanguageTool (חינם, בלי מפתח).
// רק טקסט ההודעה נשלח, בלי שמות או פרטים אחרים. כל כשל (רשת, זמן, מגבלת קצב) = בלי הצעות, וההודעה נשלחת כרגיל.
const URL = 'https://api.languagetool.org/v2/check';
const TIMEOUT_MS = 4000;

export async function checkEnglish(text) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(URL, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ language: 'en-US', text }).toString(),
    });
    if (!res.ok) return [];
    return (await res.json()).matches || [];
  } catch { return []; } finally { clearTimeout(timer); }
}
