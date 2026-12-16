import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { PARENT_STEPS, childSteps, onboardingIcons, wantsChildIntro, parentKey, childKey } from '../js/onboarding-logic.js';

test('מספר מסכים וכל מסך עם כותרת, גוף וציור', () => {
  assert.equal(PARENT_STEPS.length, 6);
  assert.equal(childSteps('דני').length, 4);
  for (const s of [...PARENT_STEPS, ...childSteps('דני')]) { assert.ok(s.title && s.body && s.art); }
  assert.match(childSteps('דני')[0].title, /דני/);
});
test('המסך האחרון בכל זרימה עם כפתור סיום משלו', () => {
  assert.ok(PARENT_STEPS.at(-1).next);
  assert.ok(childSteps('x').at(-1).next);
});
test('כל האיורים קיימים', () => {
  assert.deepEqual(onboardingIcons().filter((n) => !existsSync(`content/img/${n}.svg`)), []);
});
test('הדרכת ילד: רק ללומד חדש לגמרי ופעם אחת', () => {
  const fresh = { kind: 'learner', placement_done: false, xp: 0 };
  assert.equal(wantsChildIntro(fresh, null), true);
  assert.equal(wantsChildIntro(fresh, '1'), false);
  assert.equal(wantsChildIntro({ ...fresh, kind: 'parent' }, null), false);
  assert.equal(wantsChildIntro({ ...fresh, placement_done: true }, null), false);
  assert.equal(wantsChildIntro({ ...fresh, xp: 10 }, null), false);
  assert.equal(wantsChildIntro(null, null), false);
});
test('מפתחות אחסון נפרדים', () => assert.notEqual(parentKey('a'), childKey('a')));
