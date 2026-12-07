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

/**
 * סטטיסטיקה מול יריב אחד, מתוך כל האתגרים (בשני הכיוונים). רק אתגרים שהסתיימו נספרים בניצחונות.
 *   מחזיר { wins, losses, ties, played, waiting, rows }; rows מהחדש לישן: { id, date, mine, theirs, result, sentByMe, words }
 */
export function headToHead(challenges, meId, oppId) {
  const mine = challenges.filter((c) => (c.from_profile_id === meId && c.to_profile_id === oppId) || (c.from_profile_id === oppId && c.to_profile_id === meId));
  const seen = new Set();
  const rows = [];
  let waiting = 0;
  for (const c of mine.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))) {
    if (seen.has(c.id)) continue; // אותו אתגר מופיע גם ברשימת השולח וגם ברשימת המקבל
    seen.add(c.id);
    if (c.status !== 'completed') { if (c.status === 'pending' && new Date(c.expires_at) > new Date()) waiting += 1; continue; }
    const sentByMe = c.from_profile_id === meId;
    const m = sentByMe ? c.from_score : c.to_score;
    const t = sentByMe ? c.to_score : c.from_score;
    rows.push({ id: c.id, date: c.completed_at || c.created_at, mine: m, theirs: t, result: m === t ? 'tie' : m > t ? 'win' : 'loss', sentByMe, words: c.item_ids.length });
  }
  return {
    wins: rows.filter((r) => r.result === 'win').length, losses: rows.filter((r) => r.result === 'loss').length,
    ties: rows.filter((r) => r.result === 'tie').length, played: rows.length, waiting, rows,
  };
}
