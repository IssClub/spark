import test from 'node:test';
import assert from 'node:assert/strict';
import { videoProblems, embedUrl, scoreAnswers, XP_PER_CORRECT, roundsFor, roundsLeft, pickRound, shuffleOptions, ROUND_SIZE } from '../js/video-logic.js';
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

const bank = (n) => ({ questions: Array.from({ length: n }, (_, i) => ({ q: `q${i}`, options: ['a', 'b', 'c'], answer: i % 3 })) });
test('כמה סיבובים: לפי גודל הבנק, ולפחות אחד', () => {
  assert.equal(ROUND_SIZE, 5);
  assert.equal(roundsFor(bank(15)), 3);
  assert.equal(roundsFor(bank(10)), 2);
  assert.equal(roundsFor(bank(4)), 1);
  assert.equal(roundsLeft(bank(15), 1), 2);
  assert.equal(roundsLeft(bank(15), 5), 0);
});
test('סיבובים בלי כפילויות עד שהבנק נגמר', () => {
  const v = bank(15); let seen = []; const all = [];
  for (let r = 0; r < 3; r++) { const p = pickRound(v, seen); assert.equal(p.length, 5); assert.equal(new Set(p).size, 5); all.push(...p); seen = [...seen, ...p]; }
  assert.equal(new Set(all).size, 15);
});
test('בנק קטן: כל השאלות בסיבוב אחד, ובנק לא מתחלק משלים משאלות שנשאלו', () => {
  assert.equal(pickRound(bank(4)).length, 4);
  const p = pickRound(bank(12), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(p.length, 5); assert.equal(new Set(p).size, 5);
});
test('ערבוב תשובות שומר על התשובה הנכונה', () => {
  const q = { q: 'x', options: ['right', 'w1', 'w2'], answer: 0 };
  for (let k = 0; k < 20; k++) { const s = shuffleOptions(q); assert.equal(s.options[s.answer], 'right'); assert.deepEqual([...s.options].sort(), ['right', 'w1', 'w2']); }
});

test('גודל בנקי השאלות: 10 לסיפורים (7-9), 15 לשאר, בלי שאלות כפולות ובלי כפילות באפשרויות', () => {
  if (!existsSync('content/videos.json')) return;
  for (const v of JSON.parse(readFileSync('content/videos.json', 'utf8'))) {
    assert.ok(v.questions.length >= (v.ageMin >= 10 ? 15 : 10), `${v.title}: ${v.questions.length}`);
    assert.equal(new Set(v.questions.map((q) => q.q)).size, v.questions.length, `${v.title}: שאלות כפולות`);
    for (const q of v.questions) assert.equal(new Set(q.options).size, 3, `${v.title}: ${q.q}`);
  }
});
