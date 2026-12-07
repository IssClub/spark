// dialogue-logic.js — לוגיקה טהורה של שיחות: אורך, ובחירת תשובות שגויות לפי רמת הלומד. (נבדק ב-tests/)

const shuffle = (arr, rng) => arr.map((v) => [rng(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

/** מספר התורות הארוך ביותר בשיחה, לפס ההתקדמות. */
export function maxTurns(d, id = d.start, seen = new Set()) {
  const node = d.nodes[id];
  if (!node || seen.has(id) || !node.replies?.length) return 0;
  const next = new Set(seen).add(id);
  return 1 + Math.max(...node.replies.map((r) => maxTurns(d, r.next, next)));
}

/** כמה שגויות "קרובות" (מתעתעות) מתוך שתיים: רמה נמוכה = רחוקות וברורות, רמה גבוהה = קרובות. */
export function nearCount(level) {
  if (level < 2.5) return 0;
  if (level < 3.5) return 1;
  return 2;
}

/**
 * שלוש אפשרויות לתור: תשובה נכונה אחת (מבין הניסוחים הנכונים) ושתי שגויות לפי הרמה. מעורבות.
 * מחזיר [{ en, he, correct, reply? }].
 */
export function buildChoices(node, level, rng = Math.random) {
  const right = shuffle(node.replies, rng)[0];
  const near = shuffle(node.wrong?.near || [], rng);
  const far = shuffle(node.wrong?.far || [], rng);
  const wantNear = nearCount(level);
  const wrong = [...near.slice(0, wantNear), ...far.slice(0, 2 - Math.min(wantNear, near.length))];
  // אם חסרות שגויות מהסוג הרצוי, משלימים מהסוג השני
  for (const w of [...near, ...far]) { if (wrong.length >= 2) break; if (!wrong.includes(w)) wrong.push(w); }
  return shuffle([{ en: right.en, he: right.he, correct: true, reply: right }, ...wrong.slice(0, 2).map((w) => ({ en: w.en, he: w.he, correct: false }))], rng);
}
