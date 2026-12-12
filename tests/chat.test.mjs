import test from 'node:test';
import assert from 'node:assert/strict';
import { hasHebrew, checkOutgoing, mergeMessages, MAX_LEN } from '../js/chat-logic.js';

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
