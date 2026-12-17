import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ago, barHeights, dayLabel, familyStatus } from '../js/admin-logic.js';

const now = new Date('2026-12-17T12:00:00Z');
test('ago', () => {
  assert.equal(ago(null, now), '—');
  assert.equal(ago('2026-12-17T11:59:40Z', now), 'עכשיו');
  assert.equal(ago('2026-12-17T11:25:00Z', now), 'לפני 35 דקות');
  assert.equal(ago('2026-12-17T09:00:00Z', now), 'לפני 3 שעות');
  assert.equal(ago('2026-12-16T12:00:00Z', now), 'לפני יום');
  assert.equal(ago('2026-12-15T12:00:00Z', now), 'לפני יומיים');
  assert.equal(ago('2026-12-17T11:59:00Z', now), 'לפני דקה');
  assert.equal(ago('2026-12-17T11:00:00Z', now), 'לפני שעה');
  assert.equal(ago('2026-12-17T10:00:00Z', now), 'לפני שעתיים');
  assert.equal(ago('2026-12-10T12:00:00Z', now), 'לפני 7 ימים');
});
test('גובה עמודות', () => {
  assert.deepEqual(barHeights([0, 5, 10]), [0, 50, 100]);
  assert.deepEqual(barHeights([0, 0]), [0, 0]);
  assert.equal(barHeights([1, 100])[0], 4);
});
test('תווית יום ומצב משפחה', () => {
  assert.equal(dayLabel('2026-12-07'), '7.12');
  assert.equal(familyStatus({ last_practice: null }, now), 'none');
  assert.equal(familyStatus({ last_practice: '2026-12-15T00:00:00Z' }, now), 'active');
  assert.equal(familyStatus({ last_practice: '2026-11-01T00:00:00Z' }, now), 'idle');
});
test('המיגרציה: RLS, הרשאות ו-search_path בכל הפונקציות, בלי אימייל בקוד', () => {
  const sql = readFileSync('supabase/002_platform_admin.sql', 'utf8');
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.platform_admins from anon, authenticated/);
  assert.equal((sql.match(/^security definer/gm) || []).length, 2);
  assert.equal((sql.match(/set search_path = ''/g) || []).length, 2);
  assert.equal((sql.match(/revoke execute on function/g) || []).length, 2);
  assert.doesNotMatch(sql, /@gmail\.com/);
});
