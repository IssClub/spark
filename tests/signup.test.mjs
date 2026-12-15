import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSignup, validatePassword, parseAuthHash } from '../js/signup-logic.js';

test('הרשמה תקינה', () => assert.equal(validateSignup({ email: ' a@b.co ', pass: '12345678', pass2: '12345678' }), ''));
test('אימייל לא תקין', () => {
  for (const email of ['', 'abc', 'a@b', 'a b@c.com', '@c.com']) assert.match(validateSignup({ email, pass: '12345678', pass2: '12345678' }), /אימייל/);
});
test('סיסמה קצרה או לא זהה', () => {
  assert.match(validateSignup({ email: 'a@b.co', pass: '1234567', pass2: '1234567' }), /8 תווים/);
  assert.match(validateSignup({ email: 'a@b.co', pass: '12345678', pass2: '12345679' }), /לא זהות/);
});

test('סיסמה חדשה: קצרה או לא זהה', () => {
  assert.equal(validatePassword('12345678', '12345678'), '');
  assert.match(validatePassword('123', '123'), /8 תווים/);
  assert.match(validatePassword('12345678', 'x'), /לא זהות/);
});
test('קריאת קישור איפוס מכתובת', () => {
  const h = parseAuthHash('#access_token=AAA&refresh_token=BBB&expires_in=3600&type=recovery');
  assert.deepEqual([h.type, h.access_token, h.refresh_token, h.error], ['recovery', 'AAA', 'BBB', '']);
  assert.equal(parseAuthHash('#error=access_denied&error_description=Email+link+is+invalid+or+has+expired').error, 'Email link is invalid or has expired');
  assert.deepEqual(parseAuthHash(''), { type: '', access_token: '', refresh_token: '', error: '' });
});
