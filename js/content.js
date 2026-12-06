// content.js — טעינת התוכן (content/index.json) והפיכתו לפריטים אחידים.
// כל פריט לימוד מקבל: key ייחודי (נשמר ב-item_progress), kind, skill ו-level.
// סוג תוכן חדש (קריאה, סרטון...) מצטרף על ידי registerKind, בלי לשנות את המנוע.

const normalizers = {};

/** רושם דרך לפענח סוג תוכן: fn(רשומה מהקובץ, מיקום) מחזיר פריט. */
export function registerKind(kind, fn) { normalizers[kind] = fn; }

registerKind('word', (w) => ({
  key: `word:${w.id}`,
  kind: 'word',
  skill: 'vocabulary',
  level: w.level ?? 1,
  topic: w.topic,
  en: w.en,
  he: w.he,
  ex: w.ex,
  exHe: w.exHe,
  pos: w.pos || 'noun',
  img: w.img ? `content/img/${w.img}` : null, // מילים מופשטות (פעלים, תארים) בלי תמונה
}));

registerKind('letter', (l, i) => ({
  key: `letter:${l.id}`,
  kind: 'letter',
  skill: 'phonics',
  level: 1,
  order: i,
  upper: l.upper,
  lower: l.lower,
  hintHe: l.hintHe,
  say: l.say,
  wordKey: `word:${l.word}`,
}));

let cache = null;

async function fetchJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`failed to load ${path} (${res.status})`);
  return res.json();
}

/** טוען את כל התוכן פעם אחת. מחזיר { items, byKey, byKind(kind) }. */
export async function loadContent() {
  if (cache) return cache;
  const index = await fetchJson('content/index.json');
  const items = [];
  await Promise.all(index.packs.map(async (pack) => {
    const norm = normalizers[pack.kind];
    if (!norm) { console.warn(`content: unknown kind "${pack.kind}" in ${pack.file}, skipped`); return; }
    const data = await fetchJson(`content/${pack.file}`);
    pack.items = data.map(norm);
  }));
  for (const pack of index.packs) if (pack.items) items.push(...pack.items); // שומר על סדר החבילות
  const byKey = new Map(items.map((it) => [it.key, it]));
  cache = { items, byKey, byKind: (kind) => items.filter((it) => it.kind === kind) };
  return cache;
}

/**
 * מסיחים לשאלות רב-ברירה: פריטים מאותו סוג, שאינם הפריט עצמו.
 * preferSame מסיחים מאותו נושא ויתר מנושאים אחרים, כדי שהשאלה לא תהיה קלה מדי או קשה מדי.
 * extraFilter(candidate) מאפשר למשחק להוסיף תנאי (למשל: אות פותחת שונה).
 */
export function pickDistractors(item, pool, n, { rng = Math.random, extraFilter, preferSame = 1 } = {}) {
  const shuffle = (a) => a.map((v) => [rng(), v]).sort((x, y) => x[0] - y[0]).map((p) => p[1]);
  let ok = pool.filter((c) => c.key !== item.key && c.kind === item.kind && (!extraFilter || extraFilter(c)));
  // אותו חלק דיבר (פועל מול פועל): אחרת התשובה "מסתדרת" לבד. רק אם יש מספיק מסיחים כאלה.
  const samePos = ok.filter((c) => (c.pos || 'noun') === (item.pos || 'noun'));
  if (samePos.length >= n) ok = samePos;
  const same = shuffle(ok.filter((c) => item.topic && c.topic === item.topic));
  const other = shuffle(ok.filter((c) => !item.topic || c.topic !== item.topic));
  // preferSame מסיחים מאותו נושא קודם (חודש מול חודשים), ואז השאר מנושאים אחרים
  const out = same.slice(0, preferSame);
  for (const c of other) { if (out.length >= n) break; out.push(c); }
  for (const c of same.slice(preferSame)) { if (out.length >= n) break; out.push(c); }
  return out.slice(0, n);
}
