import test from 'node:test';
import assert from 'node:assert/strict';
import { weekKey, defaultTarget, sumCorrect, goalStatus, bonusDue } from '../js/goal.js';

test('תחילת שבוע: ראשון', () => {
  assert.equal(weekKey(new Date(2026, 11, 9)), '2026-12-06'); // רביעי -> ראשון קודם
  assert.equal(weekKey(new Date(2026, 11, 6)), '2026-12-06'); // ראשון עצמו
  assert.equal(weekKey(new Date(2026, 0, 3)), '2025-12-28'); // חוצה שנה
});
test('יעד ברירת מחדל לפי מספר הלומדים', () => {
  assert.equal(defaultTarget(0), 100);
  assert.equal(defaultTarget(3), 300);
});
test('סיכום תשובות נכונות לפי פרופיל', () => {
  const s = sumCorrect([{ profile_id: 'a', items_correct: 5 }, { profile_id: 'b', items_correct: 2 }, { profile_id: 'a', items_correct: 3 }, { profile_id: 'c', items_correct: null }]);
  assert.deepEqual(s, { total: 10, byProfile: { a: 8, b: 2, c: 0 } });
});
test('מצב המטרה: אחוז, נשאר, תורמים', () => {
  const st = goalStatus(20, sumCorrect([{ profile_id: 'a', items_correct: 8 }, { profile_id: 'b', items_correct: 2 }]));
  assert.equal(st.pct, 50); assert.equal(st.left, 10); assert.equal(st.done, false);
  assert.deepEqual(st.top.map((t) => t.id), ['a', 'b']);
  const over = goalStatus(5, sumCorrect([{ profile_id: 'a', items_correct: 8 }]));
  assert.equal(over.pct, 100); assert.equal(over.done, true); assert.equal(over.left, 0);
});
test('בונוס: רק למי שתרם ורק פעם אחת', () => {
  const done = { done: true }; const notDone = { done: false };
  assert.equal(bonusDue(done, 3, null), true);
  assert.equal(bonusDue(done, 0, null), false);
  assert.equal(bonusDue(done, 3, '1'), false);
  assert.equal(bonusDue(notDone, 3, null), false);
});
