// challenge.js — אתגרים בין אחים: בחירת המילים ותוצאה. לוגיקה טהורה (נבדקת ב-tests/).

export const CHALLENGE_SIZE = 10;
export const CHALLENGE_XP = { perCorrect: 5, played: 10, win: 20 };

const shuffled = (arr, rng) => arr.map((v) => [rng(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

/**
 * בוחרים מילים מוגנות ללומד שמקבל: ברמה שלו (או נמוכה ממנה), ומועדף שהשולח מכיר אותן (אז הוא יכול לנצח בהגינות).
 *   senderProgress: Map(key -> שורת item_progress של השולח)
 *   receiverLevel: רמת אוצר המילים של המקבל
 */
export function pickChallengeItems({ words, senderProgress, receiverLevel, size = CHALLENGE_SIZE, rng = Math.random }) {
  const maxLevel = Math.max(1, Math.round(receiverLevel)); // ברמה של המקבל, לא מעליה
  const ok = words.filter((w) => w.level <= maxLevel && w.pos !== 'question');
  const known = shuffled(ok.filter((w) => (senderProgress.get(w.key)?.reps ?? 0) > 0), rng);
  const out = known.slice(0, size);
  if (out.length < size) {
    // חסר? משלימים במילים בלתי מוכרות מהרמה הגבוהה ביותר שמותרת (קרוב לרמת המקבל)
    const rest = ok.filter((w) => !out.includes(w)).sort((a, b) => b.level - a.level || rng() - 0.5);
    out.push(...rest.slice(0, size - out.length));
  }
  return shuffled(out, rng);
}

/** 'from' | 'to' | 'tie' */
export function challengeWinner(fromScore, toScore) {
  if (fromScore === toScore) return 'tie';
  return fromScore > toScore ? 'from' : 'to';
}

/** XP למי ששיחק: על כל תשובה נכונה, על ההשתתפות, ובונוס למנצח. */
export function challengeXp(score, won) {
  return score * CHALLENGE_XP.perCorrect + CHALLENGE_XP.played + (won ? CHALLENGE_XP.win : 0);
}

/** האם האתגר עדיין פתוח לקבלה. */
export const isOpenChallenge = (c, now = new Date()) => c.status === 'pending' && new Date(c.expires_at) > now;
