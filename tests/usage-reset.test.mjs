import test from 'node:test';
import assert from 'node:assert/strict';
import { RESET_PROFILE_FIELDS, RESET_SKILL, RESET_TABLES, localKeysFor } from '../js/usage-reset.js';

test('איפוס: לא נוגע בשם, שנת לידה, אווטאר, סוג ופרופיל', () => {
  for (const k of ['display_name', 'birth_year', 'avatar', 'kind', 'id', 'family_id']) assert.ok(!(k in RESET_PROFILE_FIELDS), k);
  assert.deepEqual(RESET_PROFILE_FIELDS, { xp: 0, current_streak: 0, best_streak: 0, streak_freezes: 1, last_active_date: null, placement_done: false });
});
test('איפוס: מוחק נתוני תרגול בלבד, לא הודעות, משימות או אתגרים', () => {
  assert.deepEqual([...RESET_TABLES].sort(), ['activity_results', 'item_progress', 'profile_badges', 'sessions']);
  for (const t of ['messages', 'parent_tasks', 'challenges', 'profiles', 'profile_pins']) assert.ok(!RESET_TABLES.includes(t), t);
});
test('רמות חוזרות ל-1 ובטחון להתחלה', () => assert.deepEqual({ ...RESET_SKILL }, { level: 1, confidence: 0.3 }));
test('מפתחות המכשיר של הפרופיל תואמים למה שהאפליקציה שומרת', () => {
  const keys = localKeysFor('abc');
  assert.ok(keys.every((k) => k.endsWith('abc')));
  assert.equal(new Set(keys).size, keys.length);
});
