// video-logic.js — סרטונים עם שאלות הבנה: אימות רשומה וניקוד. לוגיקה טהורה (tests/video.test.mjs).
export const XP_PER_CORRECT = 5;
const YT_ID = /^[A-Za-z0-9_-]{11}$/;

/** רשומת סרטון תקינה: id של YouTube, כותרת, ושאלות עם 3 תשובות ואינדקס תשובה נכונה. מחזיר רשימת בעיות (ריקה = תקין). */
export function videoProblems(v) {
  const out = [];
  if (!YT_ID.test(v?.yt || '')) out.push('yt: מזהה YouTube לא תקין');
  if (!v?.title) out.push('title חסר');
  if (!Number.isInteger(v?.ageMin) || v.ageMin < 5 || v.ageMin > 18) out.push('ageMin: גיל מינימום (5–18) חסר');
  if (!Array.isArray(v?.questions) || !v.questions.length) out.push('אין שאלות');
  for (const [i, q] of (v?.questions || []).entries()) {
    if (!q.q) out.push(`שאלה ${i + 1}: טקסט חסר`);
    if (!Array.isArray(q.options) || q.options.length !== 3) out.push(`שאלה ${i + 1}: צריך בדיוק 3 תשובות`);
    else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 2) out.push(`שאלה ${i + 1}: answer חייב להיות 0..2`);
  }
  return out;
}

/** כתובת ההטמעה: youtube-nocookie, בלי סרטונים קשורים, עם כתוביות כשיש. */
export const embedUrl = (yt) => `https://www.youtube-nocookie.com/embed/${yt}?rel=0&modestbranding=1&playsinline=1&cc_load_policy=1`;

/** answers: אינדקס שנבחר לכל שאלה. מחזיר { correct, total, xp, perfect }. */
export function scoreAnswers(questions, answers) {
  const correct = questions.filter((q, i) => answers[i] === q.answer).length;
  return { correct, total: questions.length, xp: correct * XP_PER_CORRECT, perfect: correct === questions.length };
}

// ---------- סיבובי שאלות: בנק שאלות, 5 אקראיות בכל פעם ----------
export const ROUND_SIZE = 5;

/** כמה סיבובים מלאים אפשר לעשות עם הבנק (לפחות אחד, גם בבנק קטן). */
export const roundsFor = (video) => Math.max(1, Math.floor(video.questions.length / ROUND_SIZE));

/** כמה פעמים נשארו להשלים את הסרטון. */
export const roundsLeft = (video, done) => Math.max(0, roundsFor(video) - done);

/**
 * בוחר אינדקסים של שאלות לסיבוב: אקראי מתוך מה שעוד לא נשאל (seen = אינדקסים שכבר נשאלו).
 * אם נשארו פחות מ-ROUND_SIZE שלא נשאלו, משלימים משאלות שכבר נשאלו.
 */
export function pickRound(video, seen = [], rng = Math.random) {
  const all = video.questions.map((_, i) => i);
  const fresh = all.filter((i) => !seen.includes(i));
  const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const take = shuffle(fresh).slice(0, ROUND_SIZE);
  if (take.length < Math.min(ROUND_SIZE, all.length)) take.push(...shuffle(all.filter((i) => !take.includes(i))).slice(0, Math.min(ROUND_SIZE, all.length) - take.length));
  return take;
}

/** מערבב את סדר התשובות ומעדכן את האינדקס הנכון (כדי שלא ילמדו את המיקום בעל פה). */
export function shuffleOptions(question, rng = Math.random) {
  const order = question.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return { ...question, options: order.map((i) => question.options[i]), answer: order.indexOf(question.answer) };
}
