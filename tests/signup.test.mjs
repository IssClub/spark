import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSignup } from '../js/signup-logic.js';

test('הרשמה תקינה', () => assert.equal(validateSignup({ email: ' a@b.co ', pass: '12345678', pass2: '12345678' }), ''));
test('אימייל לא תקין', () => {
  for (const email of ['', 'abc', 'a@b', 'a b@c.com', '@c.com']) assert.match(validateSignup({ email, pass: '12345678', pass2: '12345678' }), /אימייל/);
});
test('סיסמה קצרה או לא זהה', () => {
  assert.match(validateSignup({ email: 'a@b.co', pass: '1234567', pass2: '1234567' }), /8 תווים/);
  assert.match(validateSignup({ email: 'a@b.co', pass: '12345678', pass2: '12345679' }), /לא זהות/);
});
