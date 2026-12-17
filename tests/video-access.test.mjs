import test from 'node:test';
import assert from 'node:assert/strict';
import { videoAccess, canPlay, passed, ageOf, PASS_RATIO } from '../js/video-access.js';

// a,b: גיל 7 רמות 1,2 · c,d: גיל 10 רמות 3,4 · e: גיל 14 רמה 5 · f: גיל 14 רמה 6
const V = [
  { yt: 'a', ageMin: 7, level: 1 }, { yt: 'b', ageMin: 7, level: 2 },
  { yt: 'c', ageMin: 10, level: 3 }, { yt: 'd', ageMin: 10, level: 4 },
  { yt: 'e', ageMin: 14, level: 5 }, { yt: 'f', ageMin: 14, level: 6 },
];
const ok = (...ids) => Object.fromEntries(ids.map((y) => [y, { correct: 4, total: 4 }]));
const yts = (list) => list.map((v) => v.yt);

test('גיל מהשנה', () => assert.equal(ageOf({ birth_year: 2017 }, new Date('2026-12-01')), 9));
test('עבר בהצלחה: סף 75%', () => {
  assert.equal(PASS_RATIO, 0.75);
  assert.equal(passed({ correct: 3, total: 4 }), true);
  assert.equal(passed({ correct: 2, total: 4 }), false);
  assert.equal(passed(undefined), false);
});
test('ילד בן 8 ברמה 1: רואה רק סרטונים של גילו עד רמה 2, ושום דבר נעול', () => {
  const a = videoAccess({ videos: V, age: 8, level: 1 });
  assert.deepEqual(yts(a.open), ['a', 'b']);
  assert.deepEqual(a.locked, []);
  assert.equal(canPlay(V[2], a), false);
});
test('רמה מגבילה גם מי שהגיל שלו גבוה: בן 15 ברמה 1 לא רואה את הקשים', () => {
  const a = videoAccess({ videos: V, age: 15, level: 1 });
  assert.deepEqual(yts(a.open), ['a', 'b']);
  assert.deepEqual(a.locked, []);
});
test('בן 15 שעבר את הפתוחים: נפתחת הרמה הבאה ללא אישור הורה (הגיל מתאים)', () => {
  const a = videoAccess({ videos: V, age: 15, level: 1, results: ok('a', 'b') });
  assert.deepEqual(yts(a.open), ['a', 'b', 'c']);
  const b = videoAccess({ videos: V, age: 15, level: 1, results: ok('a', 'b', 'c') });
  assert.deepEqual(yts(b.open), ['a', 'b', 'c', 'd']);
});
test('רמה גבוהה פותחת יותר (בן 15 ברמה 4 רואה עד 5)', () => {
  const a = videoAccess({ videos: V, age: 15, level: 4 });
  assert.deepEqual(yts(a.open), ['a', 'b', 'c', 'd', 'e']);
});
test('בן 8 שעבר את הפתוחים: הקבוצה הבאה נעולה, ורק עד רמה אחת מעל', () => {
  const a = videoAccess({ videos: V, age: 8, level: 1, results: ok('a', 'b') });
  assert.deepEqual(yts(a.open), ['a', 'b']);
  assert.deepEqual(yts(a.locked), ['c']); // d (רמה 4) עוד רחוק מדי
  assert.equal(canPlay(V[2], a), false);
});
test('עבר רק חלק: אין נעולים', () => {
  assert.deepEqual(videoAccess({ videos: V, age: 8, level: 1, results: ok('a') }).locked, []);
});
test('אישור הורה פותח את הסרטון (אם הרמה מתאימה)', () => {
  const approvals = { c: { status: 'approved' } };
  const a = videoAccess({ videos: V, age: 8, level: 1, results: ok('a', 'b'), approvals });
  assert.deepEqual(yts(a.open), ['a', 'b', 'c']);
  assert.equal(canPlay(V[2], a), true);
});
test('אישור הורה לא עוקף את הרמה', () => {
  const approvals = { e: { status: 'approved' } };
  const a = videoAccess({ videos: V, age: 8, level: 1, approvals });
  assert.equal(canPlay(V[4], a), false);
});
test('סירוב מסתיר את הסרטון, והקבוצה הבאה מתקדמת', () => {
  const approvals = { c: { status: 'rejected' }, d: { status: 'rejected' } };
  const a = videoAccess({ videos: V, age: 8, level: 5, results: ok('a', 'b'), approvals });
  assert.deepEqual(yts(a.locked), ['e', 'f']);
});
test('בן 15 ברמה גבוהה רואה הכול, ואין נעולים', () => {
  const a = videoAccess({ videos: V, age: 15, level: 6 });
  assert.equal(a.open.length, 6);
  assert.deepEqual(a.locked, []);
});
