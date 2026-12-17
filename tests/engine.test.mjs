// בדיקות למנוע ההתאמה. הרצה (צריך Node 20+ ו-ts-fsrs מותקנת במקום כלשהו):
//   TSFSRS_DIR=/path/to/dir-with-node_modules node --test tests/engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import {
  adjustLevel, downDelta, RULES, createSrs, buildPlan, nextStreak, xpFor, pickActivity, localDate, ratingMessage,
} from '../js/engine.js';
import { ACTIVITIES } from '../js/activities/catalog.js';

const require = createRequire((process.env.TSFSRS_DIR || process.cwd()) + '/');
const lib = require('ts-fsrs');
const srs = createSrs(lib);

// תוכן אמיתי, באותה צורה ש-content.js מפענח
const words = JSON.parse(fs.readFileSync('content/words-l1.json', 'utf8')).map((w) => ({
  key: `word:${w.id}`, kind: 'word', skill: 'vocabulary', level: w.level, topic: w.topic, en: w.en }));
const letters = JSON.parse(fs.readFileSync('content/letters.json', 'utf8')).map((l, i) => ({
  key: `letter:${l.id}`, kind: 'letter', skill: 'phonics', level: 1, order: i, upper: l.upper }));
const items = [...letters, ...words];

// מחולל אקראי קבוע, כדי שהבדיקות יהיו יציבות
const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('adjustLevel: מעל 85% עולים, בין 60 ל-85 נשארים, מתחת ל-60 יורדים', () => {
  assert.equal(adjustLevel(2, { correct: 9, total: 10, selfRating: 'ok' }).outcome, 'up');
  assert.equal(adjustLevel(2, { correct: 7, total: 10, selfRating: 'ok' }).outcome, 'stay');
  assert.equal(adjustLevel(2, { correct: 5, total: 10, selfRating: 'ok' }).outcome, 'down');
  assert.equal(adjustLevel(2, { correct: 9, total: 10, selfRating: 'ok' }).level, 2.15);
  assert.equal(adjustLevel(2, { correct: 5, total: 10, selfRating: 'ok' }).level, 1.9);
});

test('adjustLevel: "קשה" מוריד גם בביצועים טובים; "קל" עם ביצועים נמוכים: הביצועים קובעים', () => {
  assert.equal(adjustLevel(2, { correct: 10, total: 10, selfRating: 'hard' }).outcome, 'down');
  const r = adjustLevel(2, { correct: 4, total: 10, selfRating: 'easy' });
  assert.equal(r.outcome, 'down');
  assert.equal(r.conflict, true);
});

test('adjustLevel: מעט תשובות לא משנות רמה, וגבולות 1 ו-5.99', () => {
  assert.equal(adjustLevel(2, { correct: 2, total: 2, selfRating: 'easy' }).delta, 0);
  assert.equal(adjustLevel(1, { correct: 0, total: 10, selfRating: 'hard' }).level, 1);
  assert.equal(adjustLevel(5.95, { correct: 10, total: 10, selfRating: 'easy' }).level, 5.99);
});

test('ratingFor: טעות=Again, איטי/קשה=Hard, רגיל=Good, מהיר וקל=Easy', () => {
  const R = lib.Rating;
  assert.equal(srs.ratingFor({ correct: false, ms: 1000, selfRating: 'easy' }), R.Again);
  assert.equal(srs.ratingFor({ correct: true, ms: 9000, selfRating: 'ok' }), R.Hard);
  assert.equal(srs.ratingFor({ correct: true, ms: 2000, selfRating: 'hard' }), R.Hard);
  assert.equal(srs.ratingFor({ correct: true, ms: 4000, selfRating: 'ok' }), R.Good);
  assert.equal(srs.ratingFor({ correct: true, ms: 2000, selfRating: 'easy' }), R.Easy);
});

test('review: פריט חדש מקבל שדות תקינים לשמירה, וטעות מחזירה אותו מוקדם יותר', () => {
  const t0 = new Date('2026-12-06T10:00:00Z');
  const a = srs.review(null, lib.Rating.Good, t0);
  assert.equal(a.reps, 1);
  assert.ok(new Date(a.due) > t0);
  assert.equal(typeof a.stability, 'number');
  const later = new Date(a.due);
  const good = srs.review(a, lib.Rating.Good, later);
  const again = srs.review(a, lib.Rating.Again, later);
  assert.ok(new Date(again.due) < new Date(good.due));
});

test('nextStreak: יום ברצף, יום שהוחמץ עם הקפאה, ואיפוס בלי הקפאה', () => {
  const base = { current_streak: 5, best_streak: 5, streak_freezes: 1 };
  assert.equal(nextStreak({ ...base, last_active_date: '2026-12-05' }, '2026-12-06').current_streak, 6);
  assert.equal(nextStreak({ ...base, last_active_date: '2026-12-06' }, '2026-12-06').current_streak, 5);
  const frozen = nextStreak({ ...base, last_active_date: '2026-12-04' }, '2026-12-06');
  assert.equal(frozen.current_streak, 6);
  assert.equal(frozen.streak_freezes, 0);
  assert.equal(nextStreak({ ...base, last_active_date: '2026-12-01' }, '2026-12-06').current_streak, 1);
  assert.equal(nextStreak({ current_streak: 0, best_streak: 0, streak_freezes: 1, last_active_date: null }, '2026-12-06').current_streak, 1);
});

test('nextStreak: הקפאה חדשה כל 7 ימים, עד 3', () => {
  const r = nextStreak({ current_streak: 6, best_streak: 6, streak_freezes: 1, last_active_date: '2026-12-05' }, '2026-12-06');
  assert.equal(r.current_streak, 7);
  assert.equal(r.streak_freezes, 2);
  const cap = nextStreak({ current_streak: 6, best_streak: 6, streak_freezes: 3, last_active_date: '2026-12-05' }, '2026-12-06');
  assert.equal(cap.streak_freezes, 3);
});

test('xpFor ו-localDate', () => {
  assert.equal(xpFor(10), 70);
  assert.match(localDate(new Date(2026, 11, 6)), /^2026-12-06$/);
});

test('buildPlan: יום ראשון: לומדים אותיות ומילים, בלי חזרה', () => {
  const plan = buildPlan({ skills: { phonics: 1, vocabulary: 1 }, progress: new Map(), items, activities: ACTIVITIES, rng: seeded(3) });
  assert.equal(plan.empty, false);
  assert.equal(plan.counts.review, 0);
  const learn = plan.steps.find((s) => s.type === 'learn');
  assert.equal(learn.items.filter((i) => i.kind === 'letter').length, 2);
  assert.equal(learn.items.filter((i) => i.kind === 'word').length, 6);
  assert.deepEqual(learn.items.filter((i) => i.kind === 'letter').map((i) => i.upper), ['A', 'B']);
  const topics = new Set(learn.items.filter((i) => i.kind === 'word').map((i) => i.topic));
  assert.equal(topics.size, 6, 'מילים חדשות מנושאים שונים');
  assert.ok(plan.steps.some((s) => s.type === 'play' && s.role === 'new'));
  assert.ok(plan.steps.every((s) => s.type === 'learn' || s.items.every((i) => i.kind === s.kind)));
});

test('buildPlan: פריטים שהגיע זמנם נכנסים לחזרה, ופריטים שעוד לא הגיע זמנם לא', () => {
  const now = new Date('2026-12-10T10:00:00Z');
  const progress = new Map();
  const due = words.slice(0, 3), notDue = words.slice(3, 5);
  for (const w of due) progress.set(w.key, { reps: 2, due: '2026-12-09T10:00:00Z' });
  for (const w of notDue) progress.set(w.key, { reps: 2, due: '2026-12-20T10:00:00Z' });
  const plan = buildPlan({ skills: { phonics: 2, vocabulary: 1.5 }, progress, items, activities: ACTIVITIES, now, rng: seeded(5) });
  const rev = plan.steps.find((s) => s.role === 'review');
  const revKeys = rev.items.map((i) => i.key);
  for (const w of due) assert.ok(revKeys.includes(w.key), 'כל מה שהגיע זמנו נכנס');
  const learnKeys = plan.steps.find((s) => s.type === 'learn').items.map((i) => i.key);
  for (const w of [...due, ...notDue]) assert.ok(!learnKeys.includes(w.key), 'לא מלמדים מחדש מילים מוכרות');
  assert.equal(learnKeys.filter((k) => k.startsWith('letter:')).length, 0, 'phonics 2+ לא מקבל אותיות חדשות');
});

test('buildPlan: כשהכול מוכר ואין מה לחזור עליו, הסשן מתמלא בחזרה על מוכרות; בלי תוכן הסשן ריק', () => {
  const progress = new Map(items.map((i) => [i.key, { reps: 3, due: '2030-01-01T00:00:00Z' }]));
  const plan = buildPlan({ skills: { phonics: 1, vocabulary: 1 }, progress, items, activities: ACTIVITIES, now: new Date('2026-12-06T10:00:00Z'), rng: seeded(2) });
  assert.equal(plan.empty, false);
  assert.ok(plan.steps.every((s) => s.type === 'play' && ['review', 'challenge'].includes(s.role)));
  assert.ok(plan.steps.some((s) => s.role === 'review'), 'חזרה על מוכרות גם כשלא הגיע זמנן');
  const none = buildPlan({ skills: {}, progress, items: [], activities: ACTIVITIES });
  assert.equal(none.empty, true);
});

test('pickActivity: מכבד סוג תוכן ורמה, ונמנע מחזרה', () => {
  const rng = seeded(7);
  assert.equal(pickActivity(ACTIVITIES, { kind: 'letter', level: 1, rng }).id, 'letter-sound');
  assert.equal(pickActivity(ACTIVITIES, { kind: 'letter', level: 3, rng }), null);
  const first = pickActivity(ACTIVITIES, { kind: 'word', level: 2, rng });
  const second = pickActivity(ACTIVITIES, { kind: 'word', level: 2, exclude: new Set([first.id]), rng });
  assert.notEqual(first.id, second.id);
  for (let i = 0; i < 30; i++) assert.notEqual(pickActivity(ACTIVITIES, { kind: 'word', level: 1, rng }).id, 'spell-it');
});

test('ratingMessage: ההסבר תלוי בדירוג וגם בביצועים בפועל', () => {
  const conflict = ratingMessage('easy', adjustLevel(2, { correct: 4, total: 10, selfRating: 'easy' }));
  assert.match(conflict, /טעויות/);
  assert.match(ratingMessage('easy', adjustLevel(2, { correct: 10, total: 10, selfRating: 'easy' })), /נעלה/);
  assert.match(ratingMessage('hard', adjustLevel(2, { correct: 9, total: 10, selfRating: 'hard' })), /נוריד/);
  assert.match(ratingMessage('ok', adjustLevel(2, { correct: 7, total: 10, selfRating: 'ok' })), /הרמה הנכונה/);
  assert.match(ratingMessage('ok', adjustLevel(2, { correct: 4, total: 10, selfRating: 'ok' })), /נחזק/);
});

// ---------- מבחן מיקום ----------
import { createPlacement, startLevelForAge } from '../js/engine.js';
const bank = JSON.parse(fs.readFileSync('content/placement.json', 'utf8'));

function runPlacement(startLevel, answerFn, seed = 1) {
  const t = createPlacement({ bank, startLevel, rng: seeded(seed) });
  const asked = [];
  for (let q; (q = t.next()); ) { asked.push(q); t.record(q, answerFn(q)); }
  return { asked, result: t.result() };
}

test('בנק המבחן: 60 שאלות, 2 בכל רמה בכל מיומנות, תשובה תקינה', () => {
  assert.equal(bank.length, 60);
  for (const q of bank) {
    assert.ok(q.answer >= 0 && q.answer < q.options.length, q.id);
    assert.ok(q.ask && q.level >= 1 && q.level <= 5, q.id);
  }
  assert.equal(new Set(bank.map((q) => q.id)).size, 60);
  const cells = new Set(bank.map((q) => `${q.skill}${q.level}`));
  assert.equal(cells.size, 30);
});

test('startLevelForAge', () => {
  assert.deepEqual([8, 9, 10, 11, 12, 15].map(startLevelForAge), [1, 1, 2, 2, 3, 3]);
});

test('placement: מי שיודע הכול מגיע גבוה, ומי שלא יודע כלום יורד לרמה 1', () => {
  const top = runPlacement(3, () => true).result;
  const bottom = runPlacement(3, () => false).result;
  for (const s of Object.keys(top)) { assert.ok(top[s] >= 5, `${s} ${top[s]}`); assert.equal(bottom[s], 1); }
});

test('placement: כל מיומנות מקבלת 3 עד 4 שאלות, בלי חזרות, ומתחלפות בין מיומנויות', () => {
  const { asked } = runPlacement(2, (q) => q.level <= 3);
  const per = {};
  for (const q of asked) per[q.skill] = (per[q.skill] || 0) + 1;
  for (const n of Object.values(per)) assert.ok(n >= 3 && n <= 4, JSON.stringify(per));
  assert.equal(new Set(asked.map((q) => q.id)).size, asked.length);
  assert.ok(asked.length >= 18 && asked.length <= 24);
  assert.notEqual(asked[0].skill, asked[1].skill);
});

test('placement: לומד ברמה 3 מקבל הערכה קרובה לרמה האמיתית שלו', () => {
  const { result } = runPlacement(2, (q) => q.level <= 3, 9);
  for (const [s, v] of Object.entries(result)) assert.ok(v >= 2.5 && v <= 4.5, `${s}: ${v}`);
});

test('placement: התקדמות עולה מ-0 ל-1', () => {
  const t = createPlacement({ bank, startLevel: 2, rng: seeded(4) });
  assert.equal(t.progress(), 0);
  let last = 0;
  for (let q; (q = t.next()); ) { t.record(q, true); assert.ok(t.progress() >= 0); last = t.progress(); }
  assert.equal(last, 1);
});

// ---------- תוכן ורמות ----------
const readWords = (f) => JSON.parse(fs.readFileSync(`content/${f}`, 'utf8'));
const asItems = (arr) => arr.map((w) => ({
  key: `word:${w.id}`, kind: 'word', skill: 'vocabulary', level: w.level, topic: w.topic, pos: w.pos, en: w.en }));
const l2 = asItems(readWords('words-l2.json'));
const l3 = asItems(readWords('words-l3.json'));

test('תוכן: מזהים ייחודיים, שדות מלאים, חלק דיבר תקין, ותמונה אחת לכל מילה', () => {
  const POS = new Set(['noun', 'verb', 'adjective', 'adverb', 'preposition', 'pronoun', 'number', 'conjunction', 'question']);
  const all = [...readWords('words-l1.json'), ...readWords('words-l2.json'), ...readWords('words-l3.json'), ...readWords('words-l4.json'), ...readWords('words-l5.json')];
  assert.equal(new Set(all.map((w) => w.id)).size, all.length, 'מזהים כפולים');
  for (const w of all) {
    assert.ok(w.en && w.he && w.ex && w.exHe && w.topic, w.id);
    if (w.pos) assert.ok(POS.has(w.pos), `${w.id}: ${w.pos}`);
    if (w.img) assert.ok(fs.existsSync(`content/img/${w.img}`), `${w.id}: חסר קובץ תמונה`);
    if (w.photo) assert.ok(fs.existsSync(`content/img/${w.photo}`), `${w.id}: חסר קובץ צילום`);
  }
  const imgs = all.filter((w) => w.img).map((w) => fs.readFileSync(`content/img/${w.img}`, 'utf8'));
  assert.equal(new Set(imgs).size, imgs.length, 'שתי מילים עם אותה תמונה בדיוק');
  assert.ok(readWords('words-l2.json').every((w) => w.level === 2) && readWords('words-l3.json').every((w) => w.level === 3));
  assert.ok(all.length >= 1000);
  assert.ok(readWords('words-l4.json').every((w) => w.level === 4) && readWords('words-l5.json').every((w) => w.level === 5));
});

test('buildPlan: לומד ברמה 3 מקבל קודם מילים חדשות מהרמה הכי קרובה לו', () => {
  const all = [...letters, ...words, ...l2, ...l3];
  const plan = buildPlan({ skills: { phonics: 2, vocabulary: 3 }, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(8) });
  const fresh = plan.steps.find((s) => s.type === 'learn').items.filter((i) => i.kind === 'word');
  assert.equal(fresh.length, 6);
  assert.ok(fresh.every((w) => w.level === 3), JSON.stringify(fresh.map((w) => [w.en, w.level])));
  const l2kid = buildPlan({ skills: { phonics: 2, vocabulary: 2.4 }, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(8) });
  assert.ok(l2kid.steps.find((s) => s.type === 'learn').items.filter((i) => i.kind === 'word').every((w) => w.level === 2));
  const beginner = buildPlan({ skills: { phonics: 1, vocabulary: 1.2 }, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(8) });
  assert.ok(beginner.steps.find((s) => s.type === 'learn').items.filter((i) => i.kind === 'word').every((w) => w.level === 1));
});

// ---------- משפטים, שגיאות, דקדוק וקריאה ----------
const readJson = (f) => JSON.parse(fs.readFileSync(`content/${f}`, 'utf8'));
const extraItems = [
  ...readJson('sentences.json').map((x) => ({ key: `sentence:${x.id}`, kind: 'sentence', skill: 'writing', level: x.level, topic: 'sentences' })),
  ...readJson('mistakes.json').map((x) => ({ key: `mistake:${x.id}`, kind: 'mistake', skill: 'grammar', level: x.level, topic: 'mistakes' })),
  ...readJson('grammar.json').map((x) => ({ key: `grammar:${x.id}`, kind: 'grammar', skill: 'grammar', level: x.level, topic: 'lessons' })),
  ...readJson('passages.json').map((x) => ({ key: `passage:${x.id}`, kind: 'passage', skill: 'reading', level: x.level, topic: 'passages', questions: x.questions })),
];

test('תוכן חדש: שגיאות עם מילה שגויה אחת מזוהה, שיעורים עם תרגילים תקינים, קטעים עם שאלות', () => {
  for (const m of readJson('mistakes.json')) {
    const good = m.en.split(' '), bad = m.wrong.split(' ');
    assert.ok(bad.findIndex((w, i) => w !== good[i]) >= 0, m.id);
    assert.ok(m.why, m.id);
  }
  for (const g of readJson('grammar.json')) {
    assert.ok(g.explain.length && g.examples.length && g.exercises.length >= 4, g.id);
    for (const e of g.exercises) assert.ok(e.q.includes('___') && !e.wrong.includes(e.answer) && e.why, `${g.id}: ${e.q}`);
  }
  for (const p of readJson('passages.json')) {
    assert.ok(p.text && p.questions.length >= 2, p.id);
    for (const q of p.questions) assert.ok(!q.wrong.includes(q.answer) && q.wrong.length >= 2, `${p.id}: ${q.q}`);
  }
  for (const x of readJson('sentences.json')) assert.ok(x.en.split(' ').length >= 3 && x.en.split(' ').length <= 10, x.en);
});

test('buildPlan: מיומנות נוספת אחת בסשן, החלשה ביותר נבחרת הכי הרבה, ובלי שיעורים וקטעים באתגר', () => {
  const all = [...letters, ...words, ...l2, ...l3, ...extraItems];
  const skills = { phonics: 2, vocabulary: 3, writing: 1, grammar: 3, reading: 3 };
  const count = {};
  for (let seed = 1; seed <= 60; seed++) {
    const plan = buildPlan({ skills, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(seed) });
    const fresh = plan.steps.filter((s) => s.role === 'new').flatMap((s) => s.items);
    const extra = fresh.filter((i) => ['sentence', 'mistake', 'grammar', 'passage'].includes(i.kind));
    assert.ok(new Set(extra.map((i) => i.skill)).size <= 1, 'מיומנות נוספת אחת בלבד');
    if (extra.length) count[extra[0].skill] = (count[extra[0].skill] || 0) + 1;
    for (const s of plan.steps.filter((x) => x.role === 'challenge')) assert.ok(['letter', 'word', 'sentence', 'mistake'].includes(s.kind));
    assert.ok(plan.steps.filter((x) => x.role === 'challenge').length <= 1, 'אתגר מסוג אחד');
  }
  const top = Object.entries(count).sort((x, y) => y[1] - x[1])[0][0];
  assert.equal(top, 'writing', JSON.stringify(count));
  assert.ok(Object.keys(count).length >= 2, 'גם מיומנויות חזקות מקבלות תור: ' + JSON.stringify(count));
});

test('buildPlan: קריאה חלשה מקבלת קטע ברמה שלה; שיעור דקדוק מתחיל מהקל', () => {
  const all = [...letters, ...words, ...l2, ...l3, ...extraItems];
  let reading = 0, grammarFirst = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const r = buildPlan({ skills: { phonics: 2, vocabulary: 3, writing: 3, grammar: 3, reading: 1.5 }, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(seed) });
    const got = r.steps.filter((s) => s.role === 'new').flatMap((s) => s.items).filter((i) => i.skill === 'reading');
    if (got.length) { reading++; assert.equal(got.length, 1); assert.ok(got[0].level <= 1); }
    const g = buildPlan({ skills: { phonics: 2, vocabulary: 3, writing: 3, grammar: 1, reading: 3 }, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(seed + 100) });
    const gg = g.steps.filter((s) => s.role === 'new').flatMap((s) => s.items).filter((i) => i.skill === 'grammar');
    if (gg.length) { grammarFirst++; assert.ok(gg.every((i) => i.level === 1)); }
  }
  assert.ok(reading > 10, `קריאה הופיעה ב-${reading} מתוך 40`);
  assert.ok(grammarFirst > 10, `דקדוק הופיע ב-${grammarFirst} מתוך 40`);
});

test('מספרים: לכל מילת מספר יש ערך, בלי כפילות, וקיימים 0 עד 20 ועשרות עד 100', () => {
  const all = [...readWords('words-l2.json'), ...readWords('words-l3.json')].filter((w) => w.pos === 'number');
  assert.ok(all.every((w) => Number.isInteger(w.value)), 'חסר ערך');
  const plain = all.filter((w) => !w.ordinal).map((w) => w.value);
  assert.equal(new Set(plain).size, plain.length);
  for (let n = 0; n <= 20; n++) assert.ok(plain.includes(n), `חסר ${n}`);
  for (const t of [30, 40, 50, 60, 70, 80, 90, 100, 1000]) assert.ok(plain.includes(t), `חסר ${t}`);
  const ord = all.filter((w) => w.ordinal).map((w) => w.value).sort((a, b) => a - b);
  assert.deepEqual(ord, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('pickActivity: פעילות מספרים נבחרת רק כשיש לפחות שני מספרים בקבוצה', () => {
  const numAct = ACTIVITIES.find((a) => a.id === 'number-match');
  assert.ok(numAct);
  const nums = [{ key: 'a', kind: 'word', value: 1 }, { key: 'b', kind: 'word', value: 2 }];
  const mixed = [{ key: 'a', kind: 'word', value: 1 }, { key: 'c', kind: 'word' }, { key: 'd', kind: 'word' }];
  const rng = seeded(1);
  const hits = (items) => { let n = 0; for (let i = 0; i < 60; i++) if (pickActivity(ACTIVITIES, { kind: 'word', level: 2, rng, items }).id === 'number-match') n++; return n; };
  assert.ok(hits(nums) > 0);
  assert.equal(hits(mixed), 0);
});

// ---------- צורות פועל ----------
test('צורות פועל: שדות מלאים, עבר שונה מהבסיס, ומשפטים עם חור', () => {
  const vs = readJson('verbforms.json');
  assert.ok(vs.length >= 60);
  assert.equal(new Set(vs.map((v) => v.id)).size, vs.length);
  for (const v of vs) {
    assert.ok(v.base && v.past && v.pp && v.he, v.id);
    assert.notEqual(v.past, v.base, `${v.id}: עבר זהה לבסיס יוצר שאלה דו-משמעית`);
    assert.ok(v.pastEx.includes('___'), v.id);
    if (v.ppEx) { assert.ok(v.ppEx.includes('___'), v.id); assert.notEqual(v.pp, v.base, v.id); }
    assert.equal(typeof v.irregular, 'boolean');
    assert.ok(v.level === 2 || v.level === 3);
  }
});

test('buildPlan: צורות פועל נכנסות לדקדוק כשהוא המיומנות החלשה', () => {
  const vf = readJson('verbforms.json').map((x) => ({ key: `verbform:${x.id}`, kind: 'verbform', skill: 'grammar', level: x.level, topic: 'verbforms' }));
  const all = [...letters, ...words, ...l2, ...l3, ...vf];
  let seen = 0;
  for (let seed = 1; seed < 120; seed++) {
    const plan = buildPlan({ skills: { phonics: 2, vocabulary: 3, grammar: 2, writing: 3, reading: 3 }, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(seed) });
    const f = plan.steps.filter((s) => s.role === 'new').flatMap((s) => s.items).filter((i) => i.kind === 'verbform');
    if (f.length) { seen++; assert.equal(f.length, 3); assert.ok(f.every((i) => i.level === 2)); }
  }
  assert.ok(seen > 5, `הופיע ב-${seen} מתוך 119 סשנים`);
});

// ---------- שמות תואר: הפכים והשוואה ----------
test('הפכים: כל מילה מופיעה בזוג אחד לכל היותר, ושני צדי הזוג שונים', () => {
  const ops = readJson('opposites.json');
  assert.ok(ops.length >= 40);
  const seen = new Set();
  for (const o of ops) {
    assert.notEqual(o.a, o.b);
    assert.ok(o.heA && o.heB && [2, 3].includes(o.level), o.id);
    for (const w of [o.a, o.b]) { assert.ok(!seen.has(w), `המילה ${w} מופיעה בשני זוגות`); seen.add(w); }
  }
});

test('השוואה: צורות לפי סוג שם התואר, ומשפטים עם חור', () => {
  const ds = readJson('degrees.json');
  assert.ok(ds.length >= 35);
  for (const d of ds) {
    assert.ok(d.ex.includes('___') && d.exSup.includes('___'), d.id);
    if (d.type === 'long') { assert.equal(d.comp, `more ${d.base}`); assert.equal(d.sup, `most ${d.base}`); }
    if (d.type === 'short') assert.ok(d.comp.endsWith('er') && d.sup.endsWith('est'), d.id);
  }
});

test('buildPlan: הפכים בתוספת מילים כשאוצר המילים הוא החלש', () => {
  const ops = readJson('opposites.json').map((x) => ({ key: `opposite:${x.id}`, kind: 'opposite', skill: 'vocabulary', level: x.level, topic: 'opposites' }));
  const all = [...letters, ...words, ...l2, ...l3, ...ops];
  let seen = 0;
  for (let seed = 1; seed < 80; seed++) {
    const plan = buildPlan({ skills: { phonics: 2, vocabulary: 2, writing: 3, grammar: 3, reading: 3 }, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(seed) });
    const o = plan.steps.filter((s) => s.role === 'new').flatMap((s) => s.items).filter((i) => i.kind === 'opposite');
    if (o.length) { seen++; assert.equal(o.length, 3); }
  }
  assert.ok(seen > 0);
});

// ---------- סצנות וצבעים ----------
test('סצנות: כל חפץ הוא מילה עם איור, כל אזור בציור קיים, וכל הצבעים מקושרים לחפצים', () => {
  const allWords = [...readWords('words-l1.json'), ...readWords('words-l2.json'), ...readWords('words-l3.json')];
  const byId = Object.fromEntries(allWords.map((w) => [w.id, w]));
  const scenes = readJson('scenes.json');
  assert.ok(scenes.length >= 12);
  for (const sc of scenes) {
    assert.ok(sc.title && sc.he && [1, 2, 3].includes(sc.level), sc.id);
    if (sc.photo) continue; // נבדקות בנפרד, בבדיקת סצנות מצילומים
    if (sc.svg) {
      const svg = fs.readFileSync(`content/scenes/${sc.svg}`, 'utf8');
      assert.ok(sc.spots.length >= 6, sc.id);
      for (const sp of sc.spots) {
        assert.ok(byId[sp.w], `${sc.id}: ${sp.w} אינה מילה`);
        assert.ok(svg.includes(`data-spot="${sp.id}"`), `${sc.id}: אין אזור ${sp.id} בציור`);
      }
    } else {
      assert.ok(sc.objects.length >= 8, sc.id);
      for (const o of sc.objects) {
        assert.ok(byId[o.w]?.img, `${sc.id}: ל-${o.w} אין איור`);
        assert.ok(o.x >= 5 && o.x <= 95 && o.y >= 5 && o.y <= 95, `${sc.id}: ${o.w} מחוץ לתמונה`);
      }
      assert.equal(new Set(sc.objects.map((o) => o.w)).size, sc.objects.length, `${sc.id}: חפץ כפול`);
    }
  }
  const colors = new Set(allWords.filter((w) => w.topic === 'colors').map((w) => w.en));
  const colored = allWords.filter((w) => w.color);
  assert.ok(colored.length >= 30);
  for (const w of colored) { assert.ok(colors.has(w.color), `${w.id}: צבע לא מוכר ${w.color}`); assert.ok(w.img, w.id); }
});

test('itemLabel: לכל סוג תוכן יש תווית קצרה', async () => {
  const { itemLabel } = await import('../js/constants.js');
  assert.equal(itemLabel({ kind: 'letter', upper: 'B' }), 'B');
  assert.equal(itemLabel({ kind: 'word', en: 'cat' }), 'cat');
  assert.equal(itemLabel({ kind: 'opposite', a: 'hot', b: 'cold' }), 'hot / cold');
  assert.equal(itemLabel({ kind: 'verbform', base: 'go' }), 'go');
  assert.equal(itemLabel({ kind: 'grammar', title: 'a או an' }), 'a או an');
  assert.equal(itemLabel({ kind: 'scene', title: 'At the beach' }), 'At the beach');
});

// ---------- רמות 4–5 ----------
test('רמות 4–5: לומד ברמה 4 או 5 מקבל מילים חדשות מהרמה שלו, ושיעורי דקדוק וקריאה ברמה שלו', () => {
  const l4 = asItems(readWords('words-l4.json')), l5 = asItems(readWords('words-l5.json'));
  const gr = readJson('grammar.json').map((x) => ({ key: `grammar:${x.id}`, kind: 'grammar', skill: 'grammar', level: x.level, topic: 'lessons' }));
  const ps = readJson('passages.json').map((x) => ({ key: `passage:${x.id}`, kind: 'passage', skill: 'reading', level: x.level, topic: 'passages' }));
  const all = [...letters, ...words, ...l2, ...l3, ...l4, ...l5, ...gr, ...ps];
  for (const lv of [4, 5]) {
    const plan = buildPlan({ skills: { phonics: 2, vocabulary: lv, grammar: lv, reading: lv, writing: 9 }, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(lv) });
    const fresh = plan.steps.filter((s) => s.role === 'new').flatMap((s) => s.items);
    assert.ok(fresh.filter((i) => i.kind === 'word').every((w) => w.level === lv), `מילים ברמה ${lv}`);
    assert.ok(fresh.filter((i) => ['grammar', 'passage'].includes(i.kind)).every((i) => i.level === lv));
  }
});

test('תוכן רמות 4–5: מילים עם משפט שמכיל את המילה, ושיעורי דקדוק מלאים', () => {
  for (const f of ['words-l4.json', 'words-l5.json']) {
    const ws = readWords(f);
    assert.ok(ws.length >= 100, f);
    for (const w of ws) {
      assert.ok(w.en && w.he && w.ex && w.exHe && w.pos && w.topic, w.id);
      const stem = w.en.toLowerCase().replace(/[^a-z]/g, '').slice(0, Math.max(3, w.en.length - 3));
      assert.ok(w.ex.toLowerCase().replace(/[^a-z]/g, '').includes(stem), `${w.id}: המשפט לא מכיל את המילה`);
    }
  }
  const gr = readJson('grammar.json');
  assert.ok(gr.filter((g) => g.level === 4).length >= 8 && gr.filter((g) => g.level === 5).length >= 5);
  assert.ok(readJson('passages.json').filter((p) => p.level >= 4).length >= 8);
});

// ---------- משחק בונוס בסוף התרגול ----------
import { buildBonusOptions } from '../js/engine.js';

test('בונוס: כל משחק מקבל פריטים שמתאימים לו ולרמת הלומד, ומשחקים ששוחקו לא חוזרים', () => {
  const all = [...letters, ...words, ...l2, ...l3, ...extraItems];
  const progress = new Map(words.slice(0, 10).map((w) => [w.key, { reps: 2, due: '2030-01-01T00:00:00Z' }]));
  const skills = { phonics: 2, vocabulary: 2.5, writing: 2, grammar: 2, reading: 2 };
  const opts = buildBonusOptions({ skills, progress, items: all, activities: ACTIVITIES, rng: seeded(3) });
  assert.ok(opts.length >= 6, `רק ${opts.length} אפשרויות`);
  for (const o of opts) {
    assert.ok(o.items.length >= 1);
    assert.ok(o.items.every((i) => o.activity.kinds.includes(i.kind)), o.activity.id);
    assert.ok(o.items.every((i) => !o.activity.needs || o.activity.needs(i)), o.activity.id);
    assert.ok(o.items.every((i) => i.level <= Math.ceil(skills[i.skill] ?? 1)), `${o.activity.id}: פריט מעל הרמה`);
  }
  // מעדיפים פריטים שהילד כבר פגש
  const wm = opts.find((o) => o.activity.id === 'word-match');
  assert.ok(wm.items.filter((i) => progress.has(i.key)).length >= Math.min(6, 10));
  const excluded = buildBonusOptions({ skills, progress, items: all, activities: ACTIVITIES, rng: seeded(3), exclude: new Set(['word-match', 'memory']) });
  assert.ok(!excluded.some((o) => ['word-match', 'memory'].includes(o.activity.id)));
});

test('בונוס: משחקים שאין להם תוכן ברמה לא מוצעים, ולמתחיל לא מוצע דקדוק מתקדם', () => {
  const all = [...letters, ...words, ...extraItems];
  const opts = buildBonusOptions({ skills: { phonics: 1, vocabulary: 1 }, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(1) });
  const ids = opts.map((o) => o.activity.id);
  assert.ok(ids.includes('letter-sound') && ids.includes('word-match'));
  assert.ok(!ids.includes('spell-it'), 'Spell It מרמה 1.5');
  assert.ok(!ids.includes('number-match') && !ids.includes('color-lab'), 'אין מספרים וצבעים ברמה 1 בתוכן שנטען');
});

test('קטלוג: לכל פעילות שם בעברית, איור קיים וכמות פריטים לבונוס', () => {
  for (const a of ACTIVITIES) {
    assert.ok(a.he && a.icon && a.bonus > 0, a.id);
    assert.ok(fs.existsSync(`content/img/${a.icon}.svg`), `${a.id}: חסר איור ${a.icon}`);
  }
});

// ---------- דוח הורה ----------
import { buildReport, weekRange } from '../js/report.js';

test('weekRange: השבוע מתחיל ביום ראשון', () => {
  const r = weekRange(new Date(2026, 11, 9, 15, 0)); // רביעי 9.12.2026
  assert.equal(r.start.getDay(), 0);
  assert.equal(r.start.getDate(), 6);
  assert.equal(r.label, '6.12 – 12.12');
  assert.equal(weekRange(new Date(2026, 11, 6, 8, 0)).start.getDate(), 6); // יום ראשון עצמו
});

const NOW = new Date(2026, 11, 9, 15, 0);
const at = (day, h = 10) => new Date(2026, 11, day, h, 0).toISOString();
const base = { profile: { display_name: 'איתי' }, now: NOW, labelOf: (id) => id.replace(/^\w+:/, ''), skills: { phonics: 3.4, vocabulary: 2.4, grammar: 1.8, reading: 2.2, listening: 2.6, writing: 1.6 } };

test('דוח: ימי תרגול, דקות (סשן ארוך נחתך), מילים חדשות והצלחה', () => {
  const sessions = [
    { started_at: at(6), ended_at: at(6, 10), xp_earned: 50 },
    { started_at: new Date(2026, 11, 7, 9, 0).toISOString(), ended_at: new Date(2026, 11, 7, 9, 12).toISOString(), xp_earned: 80 },
    { started_at: new Date(2026, 11, 7, 18, 0).toISOString(), ended_at: new Date(2026, 11, 7, 20, 0).toISOString(), xp_earned: 10 }, // נשכח פתוח: נחתך ל-30
    { started_at: new Date(2026, 10, 20, 9, 0).toISOString(), ended_at: new Date(2026, 10, 20, 9, 10).toISOString(), xp_earned: 99 }, // שבוע קודם
  ];
  const progress = [
    { item_id: 'word:apple', reps: 1, lapses: 0, difficulty: 3, last_review: at(7) },
    { item_id: 'word:cat', reps: 1, lapses: 0, difficulty: 3, last_review: at(8) },
    { item_id: 'word:old', reps: 1, lapses: 0, difficulty: 3, last_review: new Date(2026, 10, 20).toISOString() },
    { item_id: 'word:dog', reps: 3, lapses: 0, difficulty: 3, last_review: at(8) },
    { item_id: 'letter:a', reps: 1, lapses: 0, difficulty: 3, last_review: at(8) },
  ];
  const results = [{ skill: 'vocabulary', items_total: 10, items_correct: 9, self_rating: 'ok', created_at: at(7) }];
  const r = buildReport({ ...base, sessions, progress, results });
  assert.equal(r.days, 2);
  assert.equal(r.minutes, 12 + 30);
  assert.equal(r.newWords, 2);
  assert.equal(r.xp, 140);
  assert.equal(Math.round(r.accuracy * 100), 90);
  assert.equal(r.skills.length, 6);
  assert.equal(r.skills.find((s) => s.skill === 'phonics').tone, 'good');
  assert.equal(r.skills.find((s) => s.skill === 'writing').tone, 'weak');
  assert.equal(r.skills.find((s) => s.skill === 'writing').pct, 12);
  assert.equal(r.insight.tone, 'good');
});

test('דוח: מילים קשות לפי כישלונות, תובנה על סתירה בין "קל" לביצועים, ושבוע בלי תרגול', () => {
  const progress = [
    { item_id: 'word:because', reps: 5, lapses: 3, difficulty: 8, last_review: at(7) },
    { item_id: 'word:enough', reps: 5, lapses: 1, difficulty: 9, last_review: at(7) },
    { item_id: 'word:tomorrow', reps: 5, lapses: 3, difficulty: 6, last_review: at(7) },
    { item_id: 'word:easy', reps: 5, lapses: 0, difficulty: 2, last_review: at(7) },
    { item_id: 'unknown:x', reps: 5, lapses: 9, difficulty: 9, last_review: at(7) },
  ];
  const conflict = [{ skill: 'grammar', items_total: 10, items_correct: 5, self_rating: 'easy', created_at: at(7) }];
  const sessions = [{ started_at: at(7), ended_at: at(7, 11), xp_earned: 50 }];
  const r = buildReport({ ...base, sessions, progress, results: conflict, labelOf: (id) => (id.startsWith('word:') ? id.slice(5) : null) });
  assert.deepEqual(r.hardWords, ['because', 'tomorrow', 'enough']);
  assert.match(r.insight.text, /דקדוק/);
  assert.match(r.insight.text, /50%/);
  const idle = buildReport({ ...base, sessions: [], progress: [], results: [] });
  assert.equal(idle.days, 0);
  assert.match(idle.insight.text, /לא היה תרגול/);
  const weak = buildReport({ ...base, sessions, progress: [], results: [{ skill: 'vocabulary', items_total: 10, items_correct: 7, self_rating: 'ok', created_at: at(7) }] });
  assert.match(weak.insight.text, /כתיבה/);
});

// ---------- משימות הורה ----------
import { encodeTask, parseTask, taskProgress, dueDateFor, dueLabel, taskTitle } from '../js/tasks.js';

test('משימות: קידוד וקריאה חזרה של שלושת הסוגים', () => {
  assert.deepEqual(parseTask({ item_ids: encodeTask({ type: 'sessions', target: 3 }) }), { type: 'sessions', target: 3 });
  assert.deepEqual(parseTask({ item_ids: encodeTask({ type: 'words', keys: ['word:because', 'word:enough'] }) }), { type: 'words', keys: ['word:because', 'word:enough'] });
  assert.deepEqual(parseTask({ item_ids: encodeTask({ type: 'free' }) }), { type: 'free' });
  assert.deepEqual(parseTask({ item_ids: [] }), { type: 'free' });
});

test('משימות: התקדמות לפי סשנים ומילים; חופשית נסגרת ידנית', () => {
  const s = { item_ids: encodeTask({ type: 'sessions', target: 3 }) };
  assert.deepEqual(taskProgress(s, { sessionsSince: 2 }), { done: false, current: 2, total: 3 });
  assert.equal(taskProgress(s, { sessionsSince: 5 }).done, true);
  const w = { item_ids: ['word:a', 'word:b', 'word:c'] };
  const r = taskProgress(w, { practicedKeys: new Set(['word:a', 'word:c', 'word:zzz']) });
  assert.deepEqual(r, { done: false, current: 2, total: 3 });
  assert.equal(taskProgress(w, { practicedKeys: new Set(['word:a', 'word:b', 'word:c']) }).done, true);
  assert.equal(taskProgress({ item_ids: ['kind:free'] }, { sessionsSince: 9 }).done, false);
});

test('משימות: תאריכי יעד וכותרות', () => {
  const now = new Date(2026, 11, 9, 12, 0); // רביעי
  assert.equal(dueDateFor('today', now), '2026-12-09');
  assert.equal(dueDateFor('tomorrow', now), '2026-12-10');
  assert.equal(dueDateFor('three', now), '2026-12-12');
  assert.equal(dueDateFor('weekend', now), '2026-12-12'); // שבת
  assert.equal(dueLabel('2026-12-09', now), 'היום');
  assert.equal(dueLabel('2026-12-10', now), 'מחר');
  assert.equal(dueLabel('2026-12-12', now), 'יום שבת 12.12');
  assert.equal(taskTitle({ type: 'sessions', target: 3 }), '3 סשנים');
  assert.match(taskTitle({ type: 'words', words: ['because', 'enough'] }), /because, enough/);
  assert.equal(taskTitle({ type: 'free', text: 'לקרוא ספר' }), 'לקרוא ספר');
});

test('משימות: evaluateTask סופר רק מה שקרה אחרי יצירת המשימה', async () => {
  const { evaluateTask } = await import('../js/tasks.js');
  const t = { created_at: '2026-12-09T10:00:00Z', item_ids: ['word:a', 'word:b'] };
  const ctx = { sessions: ['2026-12-08T10:00:00Z', '2026-12-09T11:00:00Z'], practiced: [{ item_id: 'word:a', last_review: '2026-12-09T11:05:00Z' }, { item_id: 'word:b', last_review: '2026-12-08T09:00:00Z' }] };
  assert.deepEqual(evaluateTask(t, ctx), { done: false, current: 1, total: 2 });
  const s = { created_at: '2026-12-09T10:00:00Z', item_ids: ['kind:sessions', 'target:2'] };
  assert.deepEqual(evaluateTask(s, ctx), { done: false, current: 1, total: 2 });
});

test('buildPlan: מילים ממשימת הורה נכנסות לסשן, מוכרות לחזרה וחדשות ללימוד', () => {
  const all = [...letters, ...words, ...l2, ...l3];
  const seenKey = 'word:cat', newKey = 'word:because';
  const progress = new Map([[seenKey, { reps: 3, due: '2030-01-01T00:00:00Z' }]]);
  const withBecause = [...all, { key: newKey, kind: 'word', skill: 'vocabulary', level: 1, topic: 'linkers', pos: 'conjunction', en: 'because' }];
  const plan = buildPlan({ skills: { phonics: 2, vocabulary: 1.5 }, progress, items: withBecause, activities: ACTIVITIES, rng: seeded(6), boost: [seenKey, newKey, 'word:nonexistent'] });
  const review = plan.steps.filter((s) => s.role === 'review').flatMap((s) => s.items).map((i) => i.key);
  const learn = plan.steps.find((s) => s.type === 'learn').items.map((i) => i.key);
  assert.ok(review.includes(seenKey), 'מילה מוכרת (לא הגיע זמנה) מקבלת חזרה');
  assert.ok(learn.includes(newKey), 'מילה חדשה נלמדת');
});

// ---------- אתגרים בין אחים ----------
import { pickChallengeItems, challengeWinner, challengeXp, isOpenChallenge } from '../js/challenge.js';

test('אתגר: מילים ברמת המקבל, מועדפות כאלה שהשולח מכיר, ובלי כפילויות', () => {
  const all = [...words, ...l2, ...l3];
  const progress = new Map(all.filter((w) => w.level <= 2).slice(0, 30).map((w) => [w.key, { reps: 2 }]));
  const picked = pickChallengeItems({ words: all, senderProgress: progress, receiverLevel: 2, rng: seeded(5) });
  assert.equal(picked.length, 10);
  assert.equal(new Set(picked.map((w) => w.key)).size, 10);
  assert.ok(picked.every((w) => w.level <= 2), 'לא מעל רמת המקבל');
  assert.ok(picked.every((w) => progress.has(w.key)), 'כולן מוכרות לשולח כשיש מספיק');
  // שולח שלא מכיר כלום: משלימים ממילים ברמה המותרת
  const fresh = pickChallengeItems({ words: all, senderProgress: new Map(), receiverLevel: 1.2, rng: seeded(5) });
  assert.equal(fresh.length, 10);
  assert.ok(fresh.every((w) => w.level === 1));
});

test('אתגר: מנצח, XP ותפוגה', () => {
  assert.equal(challengeWinner(8, 6), 'from');
  assert.equal(challengeWinner(5, 7), 'to');
  assert.equal(challengeWinner(6, 6), 'tie');
  assert.equal(challengeXp(7, false), 45);
  assert.equal(challengeXp(7, true), 65);
  const now = new Date('2026-12-10T10:00:00Z');
  assert.equal(isOpenChallenge({ status: 'pending', expires_at: '2026-12-12T10:00:00Z' }, now), true);
  assert.equal(isOpenChallenge({ status: 'pending', expires_at: '2026-12-09T10:00:00Z' }, now), false);
  assert.equal(isOpenChallenge({ status: 'completed', expires_at: '2026-12-12T10:00:00Z' }, now), false);
});

// ---------- חזרה חכמה: מילים קשות ומילוי ----------
import { isWeak } from '../js/engine.js';

test('isWeak: טעות שעוד לא התחזקה, או למידה מחדש; מילה יציבה יוצאת מהסבב', () => {
  assert.equal(isWeak(null), false);
  assert.equal(isWeak({ reps: 3, lapses: 1, stability: 3, state: 2 }), true);
  assert.equal(isWeak({ reps: 6, lapses: 1, stability: 20, state: 2 }), false, 'התחזקה');
  assert.equal(isWeak({ reps: 3, lapses: 0, stability: 3, state: 2 }), false, 'לא טעה מעולם');
  assert.equal(isWeak({ reps: 2, lapses: 1, stability: 1, state: 3 }), true, 'בלמידה מחדש');
});

test('buildPlan: מילים קשות חוזרות גם לפני הזמן, ומוקדמות על מילים מוכרות רגילות', () => {
  const now = new Date('2026-12-10T10:00:00Z');
  const progress = new Map();
  const hard = words.slice(0, 2), fine = words.slice(2, 12);
  for (const w of hard) progress.set(w.key, { reps: 3, lapses: 2, stability: 2, state: 2, due: '2026-12-20T10:00:00Z' });
  for (const w of fine) progress.set(w.key, { reps: 3, lapses: 0, stability: 30, state: 2, due: '2026-12-30T10:00:00Z' });
  const plan = buildPlan({ skills: { phonics: 2, vocabulary: 1.5 }, progress, items, activities: ACTIVITIES, now, rng: seeded(3) });
  const rev = plan.steps.filter((s) => s.role === 'review').flatMap((s) => s.items).map((i) => i.key);
  for (const w of hard) assert.ok(rev.includes(w.key), 'מילה קשה חוזרת');
  assert.equal(rev.length, 6, 'החזרה מתמלאת');
});

test('buildPlan: שלב האתגר מקבל 10 פריטים שונים, לא סיבוב על ארבע מילים', () => {
  const progress = new Map(words.slice(0, 40).map((w) => [w.key, { reps: 3, lapses: 0, stability: 30, state: 2, due: '2030-01-01T00:00:00Z' }]));
  const plan = buildPlan({ skills: { phonics: 2, vocabulary: 1.5 }, progress, items, activities: ACTIVITIES, now: new Date('2026-12-10T10:00:00Z'), rng: seeded(8) });
  const ch = plan.steps.find((s) => s.role === 'challenge');
  assert.ok(ch.items.length >= 8, `אתגר עם ${ch.items.length} פריטים`);
  assert.equal(new Set(ch.items.map((i) => i.key)).size, ch.items.length);
});

// ---------- משחק הרחבה מתחלף ----------
import { pickSpotlight, SPOTLIGHT_ACTIVITIES } from '../js/engine.js';

test('pickSpotlight: בוחר את המשחק ששיחקו בו הכי מזמן, או כזה שלא שיחקו בו', () => {
  const sk = { phonics: 2, vocabulary: 3, grammar: 3, reading: 3, writing: 3 };
  const mk = (kind, skill, n, extra) => Array.from({ length: n }, (_, i) => ({ key: `${kind}:${i}`, kind, skill, level: 1, ...extra }));
  const all = [...mk('opposite', 'vocabulary', 4, { a: 'big', b: 'small' }), ...mk('degree', 'grammar', 4, { base: 'big' }), ...mk('verbform', 'grammar', 4, { base: 'go' })];
  const base = { skills: sk, progress: new Map(), items: all, activities: ACTIVITIES };
  const pick = (recent) => pickSpotlight({ ...base, recent, rng: seeded(2) }).activity.id;
  assert.equal(pick(['opposites', 'degree-forms']), 'verb-forms', 'עוד לא שיחקו בו');
  assert.equal(pick(['verb-forms', 'degree-forms', 'opposites']), 'opposites', 'ששיחקו בו הכי מזמן');
  assert.equal(pick(['opposites', 'verb-forms', 'degree-forms']), 'degree-forms');
  assert.equal(pickSpotlight({ ...base, items: [] }), null);
});

test('buildPlan: מוסיף צעד spotlight אחד בכל סשן, ובלי משחק שכבר נבחר', () => {
  const progress = new Map(words.slice(0, 30).map((w) => [w.key, { reps: 3, lapses: 0, stability: 30, state: 2, due: '2030-01-01T00:00:00Z' }]));
  const plan = buildPlan({ skills: { phonics: 2, vocabulary: 3, grammar: 3, reading: 3, writing: 3 }, progress, items: [...words, ...l2, ...l3], activities: ACTIVITIES, now: new Date('2026-12-10T10:00:00Z'), rng: seeded(11) });
  const spot = plan.steps.filter((s) => s.role === 'spotlight');
  assert.ok(spot.length <= 1);
  const ids = plan.steps.filter((s) => s.type === 'play').map((s) => s.activity);
  assert.equal(new Set(ids).size, ids.length, 'בלי משחק פעמיים');
});

// ---------- שיחות ----------
import fs2 from 'node:fs';
import { maxTurns, buildChoices, nearCount } from '../js/dialogue-logic.js';

test('שיחות: כל התשובות מובילות לשלב קיים, כל שיחה מסתיימת, ויש 3 תשובות בכל תור', () => {
  const list = JSON.parse(fs2.readFileSync(new URL('../content/dialogues.json', import.meta.url), 'utf8'));
  assert.ok(list.length >= 3);
  for (const d of list) {
    assert.ok(d.nodes[d.start], `${d.id}: יש התחלה`);
    for (const [id, n] of Object.entries(d.nodes)) {
      assert.ok(n.say && n.he, `${d.id}/${id}: משפט ותרגום`);
      for (const r of n.replies || []) { assert.ok(d.nodes[r.next], `${d.id}/${id}: next קיים`); assert.ok(r.en && r.he); }
      if (n.replies) assert.equal(n.replies.length, 3, `${d.id}/${id}: שלוש תשובות`);
    }
    assert.ok(maxTurns({ ...d }) >= 3 && maxTurns(d) < 12, `${d.id}: אורך סביר`);
  }
});

// ---------- טבלת אתגרים ----------
import { headToHead } from '../js/challenge.js';

test('headToHead: ניצחונות, תיקו והפסדים מול יריב, בשני הכיוונים ובלי כפילויות', () => {
  const ch = (id, from, to, fs, ts, status = 'completed', day = 1) => ({ id, from_profile_id: from, to_profile_id: to, from_score: fs, to_score: ts, status, item_ids: new Array(10).fill('x'), created_at: `2026-12-0${day}T10:00:00Z`, completed_at: `2026-12-0${day}T11:00:00Z`, expires_at: '2099-01-01T00:00:00Z' });
  const list = [
    ch('a', 'me', 'op', 8, 6, 'completed', 1),   // ניצחתי
    ch('b', 'op', 'me', 9, 7, 'completed', 2),   // הפסדתי (הוא שלח)
    ch('c', 'op', 'me', 5, 5, 'completed', 3),   // תיקו
    ch('d', 'me', 'op', 7, null, 'pending', 4),  // ממתין
    ch('e', 'me', 'third', 10, 1, 'completed', 5), // יריב אחר
    ch('a', 'me', 'op', 8, 6, 'completed', 1),   // כפילות (גם ברשימת השולח וגם של המקבל)
  ];
  const h = headToHead(list, 'me', 'op');
  assert.deepEqual([h.wins, h.losses, h.ties, h.played, h.waiting], [1, 1, 1, 3, 1]);
  assert.equal(h.rows[0].id, 'c', 'החדש ראשון');
  assert.equal(h.rows[1].mine, 7);
  assert.equal(h.rows[1].theirs, 9);
  assert.equal(headToHead([], 'me', 'op').played, 0);
});

// ---------- פיזור ורנדומליות ----------
test('buildPlan: מילים חדשות משתנות בין סשנים, ולא תמיד אותן מילים ראשונות מהרשימה', () => {
  const all = [...letters, ...words, ...l2, ...l3];
  const seen = new Set();
  for (let i = 1; i <= 12; i++) {
    const plan = buildPlan({ skills: { phonics: 2, vocabulary: 1 }, progress: new Map(), items: all, activities: ACTIVITIES, rng: seeded(i * 7) });
    for (const w of plan.steps.find((s) => s.type === 'learn').items.filter((x) => x.kind === 'word')) seen.add(w.key);
  }
  assert.ok(seen.size >= 40, `12 סשנים הביאו רק ${seen.size} מילים שונות`);
});

test('buildPlan: נושאים שהלומד כמעט לא פגש מקבלים עדיפות על נושאים שהוא כבר מכיר', () => {
  const all = [...letters, ...words];
  const topicCount = {};
  for (const w of words) topicCount[w.topic] = (topicCount[w.topic] || 0) + 1;
  const [big] = Object.entries(topicCount).sort((a, b) => b[1] - a[1])[0];
  const progress = new Map(words.filter((w) => w.topic === big).slice(0, 25).map((w) => [w.key, { reps: 2, lapses: 0, stability: 30, state: 2, due: '2030-01-01T00:00:00Z' }]));
  let fromBig = 0, total = 0;
  for (let i = 1; i <= 40; i++) {
    const plan = buildPlan({ skills: { phonics: 2, vocabulary: 1 }, progress, items: all, activities: ACTIVITIES, rng: seeded(i), now: new Date('2026-12-10T10:00:00Z') });
    for (const w of plan.steps.find((s) => s.type === 'learn').items.filter((x) => x.kind === 'word')) { total += 1; if (w.topic === big) fromBig += 1; }
  }
  assert.ok(fromBig / total < 0.12, `${fromBig}/${total} מהנושא שכבר נלמד`);
});

// ---------- שאלות מבחן מיקום שנוצרות ----------
import { generatePlacementQuestions, misspellings } from '../js/placement-gen.js';

test('מבחן מיקום: שאלות שנוצרות תקינות, והתשובה הנכונה היא באמת המילה', () => {
  const all = ['words-l1.json', 'words-l2.json', 'words-l3.json', 'words-l4.json', 'words-l5.json'].flatMap((f) => JSON.parse(fs.readFileSync(`content/${f}`, 'utf8')))
    .map((w) => ({ key: `word:${w.id}`, kind: 'word', level: w.level, topic: w.topic, en: w.en, he: w.he, pos: w.pos || 'noun', img: w.img ? `content/img/${w.img}` : null }));
  const qs = generatePlacementQuestions({ words: all, rng: seeded(4) });
  assert.ok(qs.length >= 30, `נוצרו ${qs.length}`);
  const skills = new Set(qs.map((q) => q.skill));
  for (const s of ['vocabulary', 'listening', 'reading', 'writing']) assert.ok(skills.has(s), s);
  assert.equal(new Set(qs.map((q) => q.id)).size, qs.length, 'מזהים ייחודיים');
  for (const q of qs) {
    assert.equal(q.options.length, 3);
    assert.ok(q.answer >= 0 && q.answer < 3, q.id);
    const labels = q.options.map((o) => (typeof o === 'object' ? o.img : o));
    assert.equal(new Set(labels).size, 3, `${q.id}: אפשרויות שונות`);
  }
  const a = generatePlacementQuestions({ words: all, rng: seeded(1) }).map((q) => q.prompt || q.image || q.say).join();
  const b = generatePlacementQuestions({ words: all, rng: seeded(2) }).map((q) => q.prompt || q.image || q.say).join();
  assert.notEqual(a, b, 'כל מבחן שונה');
});

test('misspellings: שגיאות כתיב שונות מהמילה', () => {
  for (const w of ['cat', 'apple', 'banana', 'dog']) {
    const m = misspellings(w, seeded(3));
    assert.equal(m.length, 2);
    assert.ok(m.every((x) => x !== w));
  }
});

// ---------- שיחה בקול: השוואה סלחנית ובחירת תשובות לפי רמה ----------
import { matchScore, judge, tokens } from '../js/speech-match.js';

test('speech-match: קיצורים, ספרות וסימני פיסוק לא משנים', () => {
  assert.deepEqual(tokens("I'm 10, OK!"), ['i', 'am', 'ten', 'ok']);
  assert.equal(matchScore("I'm nine years old", 'I am nine years old.'), 1);
  assert.equal(matchScore('my name is Sam please', 'My name is Sam.'), 1);
});

test('judge: מקבל תשובה נכונה (גם עם מילה נוספת או טעות זיהוי קטנה), ודוחה שגויה או לא קשורה', () => {
  const correct = ['I am fine, thank you.', 'I am good.', 'I am great!'];
  const wrong = ['She is fine, thank you.', 'It is a big dog.'];
  assert.equal(judge(['I am fine thank you'], correct, wrong).ok, true);
  assert.equal(judge(['well I am good'], correct, wrong).ok, true);
  assert.equal(judge(['i am gret'], ['I am great!'], []).ok, false, 'מילה קצרה שגויה לא עוברת');
  assert.equal(judge(['it is a big dog'], correct, wrong).ok, false);
  assert.equal(judge(['she is fine thank you'], correct, wrong).ok, false, 'שגויה קרובה נדחית');
  assert.equal(judge(['hello'], correct, wrong).ok, false);
  assert.equal(judge(['I like animals', 'I love animals'], ['Yes, I like animals.'], []).ok, false, 'חסר yes');
  assert.equal(judge(['blah', 'yes I like animals'], ['Yes, I like animals.'], []).ok, true, 'חלופה שנייה של הזיהוי');
});

test('שיחות: תור עם 3 אפשרויות, אחת נכונה, והשגויות לפי הרמה (רחוקות לרמה נמוכה, קרובות לגבוהה)', () => {
  const list = JSON.parse(fs2.readFileSync(new URL('../content/dialogues.json', import.meta.url), 'utf8'));
  const node = list[0].nodes.n1;
  assert.deepEqual([nearCount(1), nearCount(3), nearCount(4.5)], [0, 1, 2]);
  const near = new Set(node.wrong.near.map((w) => w.en)), far = new Set(node.wrong.far.map((w) => w.en));
  for (let i = 0; i < 20; i++) {
    for (const [level, wantNear] of [[1, 0], [3, 1], [4.5, 2]]) {
      const c = buildChoices(node, level, seeded(i + 1));
      assert.equal(c.length, 3);
      assert.equal(c.filter((x) => x.correct).length, 1);
      const w = c.filter((x) => !x.correct);
      assert.equal(w.filter((x) => near.has(x.en)).length, wantNear, `רמה ${level}`);
      assert.equal(w.filter((x) => far.has(x.en)).length, 2 - wantNear);
    }
  }
});

test('שיחות: לכל תור 2 שגויות קרובות ו-2 רחוקות, ואף שגויה לא נחשבת נכונה', () => {
  const list = JSON.parse(fs2.readFileSync(new URL('../content/dialogues.json', import.meta.url), 'utf8'));
  for (const d of list) for (const [id, n] of Object.entries(d.nodes)) {
    if (!n.replies) continue;
    assert.equal(n.wrong.near.length, 2, `${d.id}/${id}`);
    assert.equal(n.wrong.far.length, 2, `${d.id}/${id}`);
    const allWrong = [...n.wrong.near, ...n.wrong.far].map((w) => w.en);
    for (const w of [...n.wrong.near, ...n.wrong.far]) {
      assert.ok(w.en && w.he);
      assert.equal(judge([w.en], n.replies.map((r) => r.en), allWrong).ok, false, `${d.id}/${id}: "${w.en}" נחשבת נכונה`);
    }
  }
});

// ---------- סצנות מצילומים ----------
test('סצנות מצילום: קובץ קיים, אזורי לחיצה בתוך התמונה, כל מילה קיימת, ובלי מזהים כפולים', () => {
  const scenes = JSON.parse(fs.readFileSync('content/scenes.json', 'utf8')).filter((s) => s.photo);
  assert.ok(scenes.length >= 7);
  const ids = new Set(['words-l1.json', 'words-l2.json', 'words-l3.json', 'words-l4.json', 'words-l5.json'].flatMap((f) => JSON.parse(fs.readFileSync(`content/${f}`, 'utf8'))).map((w) => w.id));
  for (const s of scenes) {
    assert.ok(fs.existsSync(`content/scenes/photos/${s.photo}`), `${s.id}: חסר קובץ`);
    assert.ok(s.ratio > 0.3 && s.ratio < 3);
    assert.ok(s.spots.length >= 8, `${s.id}: מעט אזורים`);
    assert.equal(new Set(s.spots.map((p) => p.id)).size, s.spots.length, `${s.id}: מזהים כפולים`);
    assert.equal(new Set(s.spots.map((p) => p.w)).size, s.spots.length, `${s.id}: אותה מילה בשני אזורים`);
    for (const p of s.spots) {
      assert.ok(ids.has(p.w), `${s.id}: המילה ${p.w} לא קיימת`);
      const [cx, cy, w, h] = p.at;
      assert.ok(cx - w / 2 >= -2 && cx + w / 2 <= 102 && cy - h / 2 >= -2 && cy + h / 2 <= 102, `${s.id}/${p.id}: מחוץ לתמונה`);
      assert.ok(w >= 4 && h >= 4, `${s.id}/${p.id}: קטן מדי ללחיצה`);
      for (const [mx, my, mw, mh] of p.more || []) {
        assert.ok(mx - mw / 2 >= -2 && mx + mw / 2 <= 102 && my - mh / 2 >= -2 && my + mh / 2 <= 102, `${s.id}/${p.id}: מופע נוסף מחוץ לתמונה`);
      }
    }
  }
});

// ---------- פריט בודד במשחקי בונוס: לא תמיד אותו אחד ----------
test('buildBonusOptions: משחק עם פריט אחד בוחר מה שעוד לא שיחקו, תמונות אמיתיות קודם, ולא חוזר על אותו פריט', () => {
  const scenes = [
    ...['a', 'b', 'c'].map((n) => ({ key: `scene:${n}`, kind: 'scene', skill: 'vocabulary', level: 2, title: n })),
    ...['p1', 'p2', 'p3'].map((n) => ({ key: `scene:${n}`, kind: 'scene', skill: 'vocabulary', level: 2, title: n, photo: `${n}.jpg` })),
  ];
  const tap = ACTIVITIES.filter((a) => a.id === 'tap-name');
  const skills = { vocabulary: 2.5 };
  const progress = new Map([['scene:a', { reps: 1 }]]); // רק איור אחד כבר שוחק
  const seenPhotos = new Set();
  for (let i = 0; i < 30; i++) {
    const o = buildBonusOptions({ skills, progress, items: scenes, activities: tap, rng: seeded(i + 1) });
    const pick = o[0].items[0];
    assert.ok(pick.photo, 'תמונה אמיתית שעוד לא שוחקה קודם');
    seenPhotos.add(pick.key);
  }
  assert.equal(seenPhotos.size, 3, 'כל התמונות מגיעות בתורן');
  // כשכל התמונות כבר שוחקו, עוברים לסצנות האחרות שעוד לא שוחקו
  const done = new Map([['scene:a', {}], ['scene:p1', {}], ['scene:p2', {}], ['scene:p3', {}]]);
  const o2 = buildBonusOptions({ skills, progress: done, items: scenes, activities: tap, rng: seeded(5) });
  assert.ok(['scene:b', 'scene:c'].includes(o2[0].items[0].key));
});

// ---------- מסיחים: בלי מילה עם אותו תרגום ----------
import { pickDistractors } from '../js/content.js';

test('pickDistractors: לא מציע מסיח שתרגומו זהה למילה (שתי תשובות נכונות)', () => {
  const mk = (en, he) => ({ key: `word:${en}`, kind: 'word', en, he, topic: 't', pos: 'adjective' });
  const pool = [mk('happy', 'שמח'), mk('glad', 'שמח'), mk('sad', 'עצוב'), mk('big', 'גדול'), mk('small', 'קטן'), mk('fast', 'מהיר')];
  for (let i = 0; i < 40; i++) {
    const out = pickDistractors(pool[0], pool, 3, { rng: seeded(i + 1) });
    assert.ok(out.every((c) => c.he !== 'שמח'), 'אין מסיח עם אותו תרגום');
    assert.equal(out.length, 3);
  }
});

// ---------- קול במצב שקט ----------
test('audio-session: מבקש playback כברירת מחדל ו-auto כשמכבים, ולא נכשל בלי תמיכה', async () => {
  const store = {};
  globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
  const session = { type: 'auto' };
  Object.defineProperty(globalThis, 'navigator', { value: { audioSession: session }, configurable: true });
  const m = await import('../js/audio-session.js');
  m.applyAudioSession();
  assert.equal(session.type, 'playback');
  m.setPlayInSilent(false);
  assert.equal(session.type, 'auto');
  m.setPlayInSilent(true);
  assert.equal(session.type, 'playback');
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
  assert.equal(m.audioSessionSupported(), false);
  assert.doesNotThrow(() => m.applyAudioSession());
});

// ---------- בחירת קול הקראה נעים ----------
import { rankVoice, bestVoice, isHighQuality } from '../js/voice.js';

test('voice: מעדיף Premium/Enhanced על קול רגיל, ולא בוחר קולות חידוש', () => {
  const v = (name, lang = 'en-US', local = true) => ({ name, lang, voiceURI: name, localService: local });
  const voices = [v('Fred'), v('Samantha'), v('Ava (Premium)'), v('Samantha (Enhanced)'), v('Albert'), v('Daniel', 'en-GB'), v('Carmit', 'he-IL')];
  assert.equal(bestVoice(voices).name, 'Ava (Premium)');
  assert.equal(bestVoice(voices.filter((x) => !/Premium/.test(x.name))).name, 'Samantha (Enhanced)');
  assert.equal(bestVoice(voices.filter((x) => /Fred|Albert|Samantha$|Carmit/.test(x.name))).name, 'Samantha');
  assert.ok(rankVoice(v('Fred')) < 0, 'קול חידוש מדורג נמוך');
  assert.equal(bestVoice([v('Carmit', 'he-IL')]), null, 'אין קול אנגלי');
  assert.ok(isHighQuality(v('Ava (Premium)')) && !isHighQuality(v('Samantha')));
});

test('downDelta: ירידה לפי חומרה', () => {
  assert.equal(downDelta(0.7), 0);
  assert.equal(downDelta(0.55), RULES.down);
  assert.equal(downDelta(0.4), -0.25);
  assert.equal(downDelta(0.2), -0.4);
});
test('adjustLevel: הצלחה נמוכה מאוד מורידה חזק, ו"קשה" לא מחליש את הירידה', () => {
  assert.equal(adjustLevel(3, { correct: 2, total: 10, selfRating: 'ok' }).level, 2.6);
  assert.equal(adjustLevel(3, { correct: 4, total: 10, selfRating: 'ok' }).level, 2.75);
  assert.equal(adjustLevel(3, { correct: 2, total: 10, selfRating: 'hard' }).level, 2.6);
  assert.equal(adjustLevel(1.1, { correct: 0, total: 10, selfRating: 'ok' }).level, 1); // לא מתחת ל-1
});
test('משתמש שנתקע ברמה גבוהה מדי יורד רמה שלמה תוך כמה סשנים, ומשתמש מתאים לא יורד', () => {
  const sessionsToDrop = (start, acc) => { let lvl = start; let n = 0; while (lvl > start - 1 && n < 40) { lvl = adjustLevel(lvl, { correct: Math.round(acc * 10), total: 10, selfRating: 'ok' }).level; n += 1; } return n; };
  assert.ok(sessionsToDrop(3.6, 0.3) <= 3, 'הצלחה של 30%: עד 3 סשנים');
  assert.ok(sessionsToDrop(3.6, 0.4) <= 4, 'הצלחה של 40%: עד 4 סשנים');
  assert.ok(sessionsToDrop(3.6, 0.5) >= 8, 'הצלחה של 50% (קרוב לגבול): ירידה איטית כמו קודם');
  assert.equal(adjustLevel(3, { correct: 7, total: 10, selfRating: 'ok' }).level, 3); // 70%: נשאר
});
