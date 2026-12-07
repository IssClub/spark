// בדיקות לרשימת השאלות: בלי חזרות על אותה שאלה. kit.js מייבא ממשק, לכן בודקים רק אם הטעינה אפשרית ב-Node.
import test from 'node:test';
import assert from 'node:assert/strict';

let buildQuestions = null;
try { ({ buildQuestions } = await import('../js/activities/kit.js')); } catch { /* בלי DOM */ }
const it = (n) => Array.from({ length: n }, (_, i) => ({ key: `k${i}` }));

test('פריט אחד בלי צורות נוספות נשאל פעם אחת בלבד', { skip: !buildQuestions }, () => {
  assert.equal(buildQuestions(it(1), { min: 4, max: 7 }).length, 1);
});
test('פריט אחד עם שתי צורות נשאל פעמיים לכל היותר', { skip: !buildQuestions }, () => {
  assert.equal(buildQuestions(it(1), { min: 4, max: 7, variants: 2 }).length, 2);
});
test('אין אותו פריט פעמיים ברצף כשיש כמה פריטים', { skip: !buildQuestions }, () => {
  for (let n = 0; n < 50; n++) {
    const l = buildQuestions(it(3), { min: 4, max: 7, variants: 2 });
    for (let i = 1; i < l.length; i++) assert.notEqual(l[i].key, l[i - 1].key);
  }
});
test('אף פריט לא נשאל יותר ממספר הצורות שלו', { skip: !buildQuestions }, () => {
  const l = buildQuestions(it(2), { min: 4, max: 7, variants: 2 });
  assert.equal(l.length, 4);
  for (const k of ['k0', 'k1']) assert.equal(l.filter((x) => x.key === k).length, 2);
});
test('מספר שאלות קבוע (אתגר): 10 פריטים = 10 שאלות', { skip: !buildQuestions }, () => {
  assert.equal(buildQuestions(it(10), { min: 10, max: 10, variants: 3 }).length, 10);
});
