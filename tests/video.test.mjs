import test from 'node:test';
import assert from 'node:assert/strict';
import { videoProblems, embedUrl, scoreAnswers, XP_PER_CORRECT } from '../js/video-logic.js';
import { readFileSync, existsSync } from 'node:fs';

const good = { yt: 'dQw4w9WgXcQ', title: 'T', ageMin: 7, questions: [{ q: 'Q?', options: ['a', 'b', 'c'], answer: 1 }] };
test('רשומה תקינה', () => assert.deepEqual(videoProblems(good), []));
test('מזהי YouTube שגויים נדחים', () => {
  assert.ok(videoProblems({ ...good, yt: 'short' }).length);
  assert.ok(videoProblems({ ...good, yt: 'https://youtu.be/dQw4w9WgXcQ' }).length);
});
test('שאלה חייבת 3 תשובות ותשובה נכונה 0..2', () => {
  assert.ok(videoProblems({ ...good, questions: [{ q: 'Q', options: ['a', 'b'], answer: 0 }] }).length);
  assert.ok(videoProblems({ ...good, questions: [{ q: 'Q', options: ['a', 'b', 'c'], answer: 3 }] }).length);
  assert.ok(videoProblems({ ...good, questions: [] }).length);
});
test('כתובת הטמעה בלי עוגיות וסרטונים קשורים', () => {
  const u = embedUrl('dQw4w9WgXcQ');
  assert.ok(u.startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'));
  assert.ok(u.includes('rel=0'));
});
test('ניקוד', () => {
  const qs = [{ answer: 0 }, { answer: 2 }, { answer: 1 }];
  assert.deepEqual(scoreAnswers(qs, [0, 2, 1]), { correct: 3, total: 3, xp: 3 * XP_PER_CORRECT, perfect: true });
  assert.equal(scoreAnswers(qs, [0, 0, 0]).correct, 1);
  assert.equal(scoreAnswers(qs, []).correct, 0);
});
test('אם קיים content/videos.json, כל הרשומות בו תקינות', () => {
  if (!existsSync('content/videos.json')) return;
  for (const v of JSON.parse(readFileSync('content/videos.json', 'utf8'))) assert.deepEqual(videoProblems(v), [], v.title);
});

test('ageMin חובה', () => {
  assert.ok(videoProblems({ ...good, ageMin: undefined }).length);
  assert.ok(videoProblems({ ...good, ageMin: 30 }).length);
});
test('לכל סרטון 14+ בקובץ יש ageMin ושדה channel', () => {
  if (!existsSync('content/videos.json')) return;
  for (const v of JSON.parse(readFileSync('content/videos.json', 'utf8'))) assert.ok(v.channel && v.ageMin, v.title);
});
test('התפלגות: 5 סרטונים בכל קבוצת גיל, ומזהי YouTube ייחודיים', () => {
  if (!existsSync('content/videos.json')) return;
  const list = JSON.parse(readFileSync('content/videos.json', 'utf8'));
  for (const age of [7, 10, 14]) assert.equal(list.filter((v) => v.ageMin === age).length, 5, `ageMin ${age}`);
  assert.equal(new Set(list.map((v) => v.yt)).size, list.length);
});
