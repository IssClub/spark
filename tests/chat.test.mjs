import test from 'node:test';
import assert from 'node:assert/strict';
import { hasHebrew, checkOutgoing, mergeMessages, suggestionFor, applySuggestions, errorSpans, markSegments, unreadByKey, totalUnread, MAX_LEN } from '../js/chat-logic.js';

test('זיהוי עברית', () => {
  assert.equal(hasHebrew('hello'), false);
  assert.equal(hasHebrew('hello שלום'), true);
  assert.equal(hasHebrew(''), false);
});
test('הודעה ריקה או ארוכה נדחית', () => {
  assert.deepEqual(checkOutgoing('   '), { ok: false, reason: 'empty' });
  assert.equal(checkOutgoing('a'.repeat(MAX_LEN + 1)).reason, 'long');
  assert.equal(checkOutgoing('a'.repeat(MAX_LEN)).ok, true);
});
test('עברית חסומה לילד, פתוחה אחרי ביטול נעילה ותמיד להורה', () => {
  assert.equal(checkOutgoing('שלום').reason, 'hebrew');
  assert.equal(checkOutgoing('hi שלום').reason, 'hebrew');
  assert.equal(checkOutgoing('שלום', { hebrewUnlocked: true }).ok, true);
  assert.equal(checkOutgoing('שלום', { isParent: true }).ok, true);
});
test('הטקסט נחתך מרווחים', () => {
  assert.equal(checkOutgoing('  hi  ').body, 'hi');
});
test('מיזוג הודעות: בלי כפילויות ומסודר לפי זמן', () => {
  const a = [{ id: '1', created_at: '2026-01-01T10:00:00Z' }, { id: '3', created_at: '2026-01-01T12:00:00Z' }];
  const b = [{ id: '2', created_at: '2026-01-01T11:00:00Z' }, { id: '3', created_at: '2026-01-01T12:00:00Z' }];
  assert.deepEqual(mergeMessages(a, b).map((m) => m.id), ['1', '2', '3']);
});

const M = (offset, length, value, cat = 'GRAMMAR') => ({ offset, length, replacements: [{ value }], rule: { id: 'X', category: { id: cat } } });
test('תיקון: מחיל הצעות מהסוף להתחלה', () => {
  // "i has a dog" -> "I have a dog" (שתי התאמות)
  assert.equal(applySuggestions('i has a dog', [M(0, 1, 'I'), M(2, 3, 'have')]), 'I have a dog');
});
test('תיקון: מתעלם מסגנון, מהתאמות בלי הצעה ומחפיפות', () => {
  assert.equal(suggestionFor('hello', [M(0, 5, 'Hi', 'STYLE')]), null);
  assert.equal(suggestionFor('hello', [{ offset: 0, length: 5, replacements: [], rule: { id: 'X', category: { id: 'TYPOS' } } }]), null);
  assert.equal(suggestionFor('abc def', []), null);
  assert.equal(applySuggestions('abcdef', [M(0, 4, 'X'), M(2, 3, 'Y')]), 'abYf'); // החופפת נדלגת
});

test('סימון טעויות: מיקומים וקטעים', () => {
  const spans = errorSpans('i has a dog', [M(0, 1, 'I'), M(2, 3, 'have'), M(5, 0, 'x')]);
  assert.deepEqual(spans, [[0, 1], [2, 3], [5, 1]]);
  assert.deepEqual(markSegments('i has a dog', [[0, 1], [2, 3]]), [
    { text: 'i', bad: true }, { text: ' ', bad: false }, { text: 'has', bad: true }, { text: ' a dog', bad: false }]);
  assert.deepEqual(markSegments('ok', []), [{ text: 'ok', bad: false }]);
});

test('הודעות חדשות: רק מאחרים, רק אליי, ורק אחרי הפתיחה האחרונה', () => {
  const t = (n) => new Date(1000 * n).toISOString();
  const msgs = [
    { from_profile_id: 'a', to_profile_id: null, created_at: t(10) },   // משפחה, חדשה
    { from_profile_id: 'a', to_profile_id: null, created_at: t(1) },    // לפני הפתיחה
    { from_profile_id: 'me', to_profile_id: null, created_at: t(20) },  // שלי
    { from_profile_id: 'a', to_profile_id: 'me', created_at: t(30) },   // פרטית אליי
    { from_profile_id: 'a', to_profile_id: 'b', created_at: t(40) },    // פרטית לאחר
  ];
  const by = unreadByKey(msgs, 'me', { __init: 5000 });
  assert.deepEqual(by, { family: 1, a: 1 });
  assert.equal(totalUnread(by), 2);
  assert.deepEqual(unreadByKey(msgs, 'me', { __init: 5000, family: 15000, a: 35000 }), {});
});
