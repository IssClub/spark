import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { OPPOSITES, DEGREES, iconsUsed, opposite_key } from '../js/visuals.js';

const opp = JSON.parse(readFileSync('content/opposites.json', 'utf8'));
const deg = JSON.parse(readFileSync('content/degrees.json', 'utf8'));

test('לכל זוג הפכים יש הדמיה', () => {
  const missing = opp.filter((o) => !OPPOSITES[opposite_key(o)]).map(opposite_key);
  assert.deepEqual(missing, []);
});
test('לכל שם תואר בהשוואות יש הדמיה', () => {
  assert.deepEqual(deg.filter((d) => !DEGREES[d.id]).map((d) => d.id), []);
});
test('אין מפרטים יתומים (מפתח שאינו בתוכן)', () => {
  const ok = new Set(opp.map(opposite_key));
  assert.deepEqual(Object.keys(OPPOSITES).filter((k) => !ok.has(k)), []);
  const ids = new Set(deg.map((d) => d.id));
  assert.deepEqual(Object.keys(DEGREES).filter((k) => !ids.has(k)), []);
});
test('כל האיורים שהמפרטים מפנים אליהם קיימים', () => {
  assert.deepEqual(iconsUsed().filter((n) => !existsSync(`content/img/${n}.svg`)), []);
});
test('מפרט הפכים תקין: pair של שניים, או svg עם levels / זוג שמות', () => {
  for (const [k, s] of Object.entries(OPPOSITES)) {
    if (s.pair) assert.equal(s.pair.length, 2, k);
    else if (s.scale) assert.ok(s.hi === 'a' || s.hi === 'b', k);
    else assert.ok(Array.isArray(s.svg) || (s.svg && s.levels?.length === 2), k);
  }
  for (const [k, s] of Object.entries(DEGREES)) assert.ok(s.seq?.length === 3 || ['up', 'down'].includes(s.dir), k);
});
