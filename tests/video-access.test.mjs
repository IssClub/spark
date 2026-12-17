import test from 'node:test';
import assert from 'node:assert/strict';
import { videoAccess, canPlay, passed, ageOf, PASS_RATIO } from '../js/video-access.js';

const V = [{ yt: 'a', ageMin: 7 }, { yt: 'b', ageMin: 7 }, { yt: 'c', ageMin: 10 }, { yt: 'd', ageMin: 10 }, { yt: 'e', ageMin: 14 }];
const ok = (yt) => ({ [yt]: { correct: 4, total: 4 } });
const yts = (list) => list.map((v) => v.yt);

test('גיל מהשנה', () => assert.equal(ageOf({ birth_year: 2017 }, new Date('2026-12-01')), 9));
test('עבר בהצלחה: סף 75%', () => {
  assert.equal(PASS_RATIO, 0.75);
  assert.equal(passed({ correct: 3, total: 4 }), true);
  assert.equal(passed({ correct: 2, total: 4 }), false);
  assert.equal(passed(undefined), false);
});
test('ילד בן 8 רואה רק סרטונים של גילו, ושום דבר נעול לפני שעבר אותם', () => {
  const a = videoAccess({ videos: V, age: 8 });
  assert.deepEqual(yts(a.open), ['a', 'b']);
  assert.deepEqual(a.locked, []);
  assert.equal(canPlay(V[2], a), false);
});
test('אחרי שעבר את כל הפתוחים: מוצגת (נעולה) רק קבוצת הגיל הבאה', () => {
  const a = videoAccess({ videos: V, age: 8, results: { ...ok('a'), ...ok('b') } });
  assert.deepEqual(yts(a.locked), ['c', 'd']);
  assert.equal(canPlay(V[2], a), false);
});
test('עבר רק חלק: אין נעולים', () => {
  assert.deepEqual(videoAccess({ videos: V, age: 8, results: ok('a') }).locked, []);
});
test('אישור הורה פותח את הסרטון, ואז הבא בתור הוא הקבוצה הבאה', () => {
  const approvals = { c: { status: 'approved' } };
  const a = videoAccess({ videos: V, age: 8, results: { ...ok('a'), ...ok('b') }, approvals });
  assert.deepEqual(yts(a.open), ['a', 'b', 'c']);
  assert.equal(canPlay(V[2], a), true);
  assert.deepEqual(a.locked, []); // c עוד לא נעברה
  const b = videoAccess({ videos: V, age: 8, results: { ...ok('a'), ...ok('b'), ...ok('c') }, approvals });
  assert.deepEqual(yts(b.locked), ['d']); // d עוד באותה קבוצה
});
test('סירוב מסתיר את הסרטון, והקבוצה הבאה מתקדמת', () => {
  const approvals = { c: { status: 'rejected' }, d: { status: 'rejected' } };
  const a = videoAccess({ videos: V, age: 8, results: { ...ok('a'), ...ok('b') }, approvals });
  assert.deepEqual(yts(a.locked), ['e']);
});
test('בן 14 רואה הכול, ואין נעולים', () => {
  const a = videoAccess({ videos: V, age: 14 });
  assert.equal(a.open.length, 5);
  assert.deepEqual(a.locked, []);
});
