import test from 'node:test';
import assert from 'node:assert/strict';
import { createOutbox, pending, newId, MAX_ITEMS } from '../js/outbox.js';

const fakeStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };

test('הוספה, עדכון ומחיקה לפי outboxId', () => {
  const ob = createOutbox(fakeStorage());
  ob.put({ outboxId: 'a', saved: {} });
  ob.put({ outboxId: 'b' });
  ob.put({ outboxId: 'a', saved: { items: true } }); // עדכון, לא כפילות
  assert.equal(ob.list().length, 2);
  assert.deepEqual(ob.list().find((x) => x.outboxId === 'a').saved, { items: true });
  ob.remove('a');
  assert.deepEqual(ob.list().map((x) => x.outboxId), ['b']);
});
test('נשמר גם אחרי "פתיחה מחדש" (אותו storage)', () => {
  const st = fakeStorage();
  createOutbox(st).put({ outboxId: 'x', profileId: 'p' });
  assert.equal(createOutbox(st).list()[0].profileId, 'p');
});
test('מגבלת גודל: נשמרים האחרונים בלבד', () => {
  const ob = createOutbox(fakeStorage());
  for (let i = 0; i < MAX_ITEMS + 5; i++) ob.put({ outboxId: `i${i}` });
  assert.equal(ob.list().length, MAX_ITEMS);
  assert.equal(ob.list()[0].outboxId, 'i5');
});
test('storage חסר או שבור לא קורס', () => {
  const ob = createOutbox(null);
  ob.put({ outboxId: 'a' });
  assert.deepEqual(ob.list(), []);
  const bad = createOutbox({ getItem: () => '{not json', setItem: () => { throw new Error('full'); } });
  bad.put({ outboxId: 'a' });
  assert.deepEqual(bad.list(), []);
});
test('מה לשלוח: רק משפחה נוכחית, בלי מה שכבר בשליחה, מהישן לחדש', () => {
  const list = [{ outboxId: '3', familyId: 'f', queuedAt: 30 }, { outboxId: '1', familyId: 'f', queuedAt: 10 }, { outboxId: '2', familyId: 'g', queuedAt: 20 }, { outboxId: '4', familyId: 'f', queuedAt: 40 }];
  assert.deepEqual(pending(list, 'f', new Set(['4'])).map((x) => x.outboxId), ['1', '3']);
});
test('מזהים ייחודיים', () => assert.notEqual(newId(), newId()));
