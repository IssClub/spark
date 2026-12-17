import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { AVATAR_CHARS, charKey, charTint } from '../js/avatars.js';

test('כל דמויות האווטאר קיימות כאיורים, בלי כפילויות', () => {
  assert.deepEqual(AVATAR_CHARS.filter((k) => !existsSync(`content/img/${k}.svg`)), []);
  assert.equal(new Set(AVATAR_CHARS).size, AVATAR_CHARS.length);
});
test('מפתח אווטאר: c:<דמות>, וערכים ישנים (צבעים) לא נחשבים דמות', () => {
  assert.equal(charKey('c:fox'), 'fox');
  assert.equal(charKey('violet'), null);
  assert.equal(charKey('fox'), null);
  assert.ok(`c:${AVATAR_CHARS.reduce((a, b) => (a.length > b.length ? a : b))}`.length <= 30);
});
test('גוון הרקע יציב לפי הדמות', () => assert.equal(charTint('fox'), charTint('fox')));
test('בשיחות אין סימון "(ניסוח שגוי)" שחושף תשובות שגויות', () => {
  assert.doesNotMatch(readFileSync('content/dialogues.json', 'utf8'), /ניסוח שגוי/);
});
