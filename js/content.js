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
  value: w.value, // מספרים: הערך המספרי (לפעילות Number Match)
  ordinal: w.ordinal || false,
  color: w.color, // צבע האובייקט (לפעילות Color Lab)
  // תמונה אמיתית (photo) קודמת לאיור הקטן (img). icon = האיור הקטן, לסצנות מאוירות ולצבעים.
  img: w.photo ? `content/img/${w.photo}` : (w.img ? `content/img/${w.img}` : null), // מילים מופשטות (פעלים, תארים) בלי תמונה
  icon: w.img ? `content/img/${w.img}` : null,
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

registerKind('sentence', (x) => ({
  key: `sentence:${x.id}`, kind: 'sentence', skill: 'writing', level: x.level, topic: 'sentences',
  en: x.en, he: x.he, tokens: x.en.split(' '),
}));

registerKind('mistake', (x) => {
  const good = x.en.split(' ');
  const bad = x.wrong.split(' ');
  const badIndex = bad.findIndex((w, i) => w !== good[i]);
  return {
    key: `mistake:${x.id}`, kind: 'mistake', skill: 'grammar', level: x.level, topic: 'mistakes',
    en: x.en, wrong: x.wrong, why: x.why, tokens: bad, badIndex,
  };
});

registerKind('grammar', (x) => ({
  key: `grammar:${x.id}`, kind: 'grammar', skill: 'grammar', level: x.level, topic: 'lessons',
  title: x.title, explain: x.explain, examples: x.examples, exercises: x.exercises,
}));

registerKind('verbform', (x) => ({
  key: `verbform:${x.id}`, kind: 'verbform', skill: 'grammar', level: x.level, topic: 'verbforms',
  base: x.base, past: x.past, pp: x.pp, he: x.he, irregular: x.irregular, pastEx: x.pastEx, ppEx: x.ppEx || null,
}));

registerKind('opposite', (x) => ({
  key: `opposite:${x.id}`, kind: 'opposite', skill: 'vocabulary', level: x.level, topic: 'opposites',
  a: x.a, b: x.b, heA: x.heA, heB: x.heB,
}));

registerKind('degree', (x) => ({
  key: `degree:${x.id}`, kind: 'degree', skill: 'grammar', level: x.level, topic: 'degrees',
  base: x.base, comp: x.comp, sup: x.sup, he: x.he, type: x.type, ex: x.ex, exSup: x.exSup,
}));

registerKind('scene', (x) => ({
  key: `scene:${x.id}`, kind: 'scene', skill: 'vocabulary', level: x.level, topic: 'scenes',
  id: x.id, title: x.title, he: x.he, bg: x.bg, objects: x.objects || [], svg: x.svg || null, spots: x.spots || null,
  photo: x.photo || null, ratio: x.ratio || 1.5, // photo: צילום עם אזורי לחיצה באחוזים [מרכז x, מרכז y, רוחב, גובה]
}));

registerKind('dialogue', (x) => ({
  key: `dialogue:${x.id}`, kind: 'dialogue', skill: 'listening', level: x.level, topic: 'dialogues',
  title: x.title, he: x.he, start: x.start, nodes: x.nodes,
}));

registerKind('passage', (x) => ({
  key: `passage:${x.id}`, kind: 'passage', skill: 'reading', level: x.level, topic: 'passages',
  title: x.title, text: x.text, questions: x.questions,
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
  // לא מסיחים שתרגומם זהה לתרגום המילה (happy/glad = שמח): אחרת יש שתי תשובות נכונות
  const sameMeaning = (c) => (item.he && c.he && c.he === item.he) || (item.en && c.en && c.en.toLowerCase() === item.en.toLowerCase());
  let ok = pool.filter((c) => c.key !== item.key && c.kind === item.kind && !sameMeaning(c) && (!extraFilter || extraFilter(c)));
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
