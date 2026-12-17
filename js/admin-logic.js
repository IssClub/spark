// admin-logic.js — עזרים לדשבורד המנהל הראשי (לוגיקה טהורה, נבדקת ב-tests/admin.test.mjs).

/** "עכשיו", "לפני 5 דקות", "לפני 3 שעות", "לפני 2 ימים", או '—' אם אין. */
export function ago(iso, now = new Date()) {
  if (!iso) return '—';
  const min = Math.max(0, Math.round((now - new Date(iso)) / 60000));
  if (min < 1) return 'עכשיו';
  if (min < 60) return min === 1 ? 'לפני דקה' : min === 2 ? 'לפני 2 דקות' : `לפני ${min} דקות`;
  const h = Math.round(min / 60);
  if (h < 24) return h === 1 ? 'לפני שעה' : h === 2 ? 'לפני שעתיים' : `לפני ${h} שעות`;
  const d = Math.round(h / 24);
  return d === 1 ? 'לפני יום' : d === 2 ? 'לפני יומיים' : `לפני ${d} ימים`;
}

/** גובה עמודה באחוזים (לפחות 4% כשיש ערך, כדי שיהיה נראה). */
export function barHeights(values) {
  const max = Math.max(1, ...values);
  return values.map((v) => (v > 0 ? Math.max(4, Math.round((v / max) * 100)) : 0));
}

/** תווית יום קצרה (D.M) מ-YYYY-MM-DD. */
export function dayLabel(day) {
  const [, m, d] = String(day).split('-').map(Number);
  return `${d}.${m}`;
}

/** סטטוס משפחה: פעילה השבוע / ישנה / לא התחילה. */
export function familyStatus(f, now = new Date()) {
  if (!f.last_practice) return 'none';
  return now - new Date(f.last_practice) <= 7 * 86400000 ? 'active' : 'idle';
}
