import test from 'node:test';
import assert from 'node:assert/strict';
import { canDeleteProfile, nameMatches } from '../js/profile-delete.js';

const kid = { id: 'k', kind: 'learner' };
const mom = { id: 'm', kind: 'parent', linked_user_id: 'u1' };
const dad = { id: 'd', kind: 'parent', linked_user_id: null };
const all = [mom, dad, kid];

test('רק מנהל מוחק', () => {
  assert.equal(canDeleteProfile({ profile: kid, profiles: all, userId: 'u1', admin: false }).ok, false);
  assert.equal(canDeleteProfile({ profile: kid, profiles: all, userId: 'u1', admin: true }).ok, true);
});
test('אי אפשר למחוק את פרופיל ההורה של החשבון המחובר', () => {
  const r = canDeleteProfile({ profile: mom, profiles: all, userId: 'u1', admin: true });
  assert.equal(r.ok, false); assert.match(r.reason, /המחובר/);
});
test('הורה נוסף אפשר למחוק, אבל לא את הורה אחרון', () => {
  assert.equal(canDeleteProfile({ profile: dad, profiles: all, userId: 'u1', admin: true }).ok, true);
  const r = canDeleteProfile({ profile: dad, profiles: [dad, kid], userId: 'u9', admin: true });
  assert.equal(r.ok, false); assert.match(r.reason, /לפחות/);
});
test('אישור בשם: התאמה מדויקת בלי רווחים בקצוות', () => {
  assert.equal(nameMatches('דני', ' דני '), true);
  assert.equal(nameMatches('דני', 'דנ'), false);
  assert.equal(nameMatches('דני', ''), false);
  assert.equal(nameMatches('', ''), false);
});
