import test from 'node:test';
import assert from 'node:assert/strict';
import { parseInviteToken, inviteLink } from '../js/invite-logic.js';

const T = 'a1'.repeat(24);
test('קוד תקין, בכל צורה', () => {
  assert.equal(parseInviteToken(T), T);
  assert.equal(parseInviteToken(`  ${T.toUpperCase()} `), T);
  assert.equal(parseInviteToken(`https://x.github.io/spark/?join=${T}`), T);
  assert.equal(parseInviteToken(`?join=${T}&a=1`), T);
});
test('קוד לא תקין', () => {
  for (const bad of [null, undefined, '', 'abc', 'zz'.repeat(24), T + 'a', T.slice(1)]) assert.equal(parseInviteToken(bad), null);
});
test('בניית קישור: מחליף פרמטרים קודמים ומשמיר את הנתיב', () => {
  assert.equal(inviteLink('https://issclub.github.io/spark/?x=1#fx-demo', T), `https://issclub.github.io/spark/?join=${T}`);
});
