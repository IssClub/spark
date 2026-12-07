// speech-match.js — השוואה סלחנית בין מה שהילד אמר (או כתב) לבין התשובות המתאימות. לוגיקה טהורה (נבדקת ב-tests/).

const CONTRACTIONS = {
  "i'm": 'i am', "it's": 'it is', "don't": 'do not', "doesn't": 'does not', "isn't": 'is not', "can't": 'can not', "what's": 'what is',
  "that's": 'that is', "i'd": 'i would', "i'll": 'i will', "let's": 'let us', "he's": 'he is', "she's": 'she is', "you're": 'you are',
  "we're": 'we are', "they're": 'they are', "won't": 'will not', "didn't": 'did not', "o'clock": 'oclock', "i've": 'i have',
};
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const FILLERS = new Set(['please', 'uh', 'um', 'hmm', 'well', 'oh', 'okay', 'ok']);

/** מילים מנורמלות: אותיות קטנות, בלי פיסוק, קיצורים מורחבים, ספרות כמילים. */
export function tokens(text) {
  let s = String(text || '').toLowerCase().replace(/[’‘]/g, "'");
  for (const [k, v] of Object.entries(CONTRACTIONS)) s = s.split(k).join(v);
  return s.replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean).map((w) => (/^\d+$/.test(w) && +w <= 20 ? NUMBERS[+w] : w));
}

function lev(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[a.length][b.length];
}
const same = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && lev(a, b) <= 1); // טעות זיהוי קטנה במילה ארוכה

/**
 * ציון 0..1: כמה מהמילים של התשובה המצופה נאמרו, עם קנס קטן על מילים נוספות.
 * 0 אם נאמרו יותר מדי מילים לא קשורות (יותר מכפול מהתשובה).
 */
export function matchScore(heard, expected) {
  const want = tokens(expected).filter((w) => !FILLERS.has(w));
  const got = tokens(heard).filter((w) => !FILLERS.has(w));
  if (!want.length || !got.length) return 0;
  const pool = [...got];
  let hit = 0;
  for (const w of want) {
    const i = pool.findIndex((g) => same(g, w));
    if (i >= 0) { hit += 1; pool.splice(i, 1); }
  }
  if (got.length > want.length * 2 + 2) return 0;
  const extra = got.length - hit; // מילים שנאמרו ואינן בתשובה: קנס קטן, כדי שניסוח שגוי עם מילה נוספת לא ייחשב נכון
  return Math.max(0, hit / want.length - 0.1 * extra);
}

/**
 * transcripts: חלופות הזיהוי. correct / wrong: רשימות של משפטים באנגלית.
 * מחזיר { ok, index, score }: ok רק אם התשובה קרובה מספיק לנכונה, וקרובה אליה יותר מאשר לכל שגויה.
 */
export function judge(transcripts, correct, wrong = [], threshold = 0.8) {
  let best = { index: -1, score: 0 };
  let worst = 0;
  for (const t of transcripts) {
    correct.forEach((c, i) => { const s = matchScore(t, c); if (s > best.score) best = { index: i, score: s }; });
    for (const w of wrong) worst = Math.max(worst, matchScore(t, w));
  }
  return { ok: best.score >= threshold && best.score >= worst, index: best.index, score: best.score };
}
