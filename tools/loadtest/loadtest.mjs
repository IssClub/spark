#!/usr/bin/env node
// loadtest.mjs — בדיקת עומס ל-Spark: N משתמשים וירטואליים במקביל מבצעים את הפעולות הרגילות של האפליקציה מול Supabase.
// שימוש: node tools/loadtest/loadtest.mjs [--accounts 10] [--vus 30] [--duration 120] [--think 1500]
// הבדיקה יוצרת חשבונות ומשפחות בדיקה (שם המשפחה מתחיל ב-LOADTEST). למחיקה אחריה: tools/loadtest/cleanup.sql
// דורש: הרשמה פתוחה ובלי אימות מייל (Confirm email כבוי), אחרת ההרשמה מחזירה בלי כניסה והבדיקה נעצרת.
// ה-key הוא ה-publishable (ציבורי מטבעו). ה-secret / service_role לעולם לא כאן.

const URL_BASE = process.env.SUPABASE_URL || 'https://cxcnppzggzhtcpgnxank.supabase.co';
const KEY = process.env.SUPABASE_KEY || 'sb_publishable_XUhITNOkZsHxow9AUWcnqA_KNdK8Rgn';
const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? Number(process.argv[i + 1]) : dflt; };
const ACCOUNTS = arg('accounts', 10);
const VUS = arg('vus', 30);
const DURATION_S = arg('duration', 120);
const THINK_MS = arg('think', 1500);

const stats = new Map(); // שם בקשה -> { ms: [], errors: 0 }
const record = (name, ms, ok) => {
  const s = stats.get(name) || { ms: [], errors: 0 };
  s.ms.push(ms); if (!ok) s.errors += 1; stats.set(name, s);
};
const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))] : 0; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = (n) => Math.floor(Math.random() * n);

async function call(name, method, path, { token, body, headers = {}, count = true } = {}) {
  const t0 = performance.now();
  let ok = false; let data = null;
  try {
    const res = await fetch(`${URL_BASE}${path}`, {
      method, body: body ? JSON.stringify(body) : undefined,
      headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    });
    ok = res.ok;
    const text = await res.text();
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  } catch { ok = false; }
  if (count) record(name, performance.now() - t0, ok);
  return { ok, data };
}

async function setupAccount(i) {
  const email = `loadtest+${Date.now()}-${i}@example.com`;
  const password = `Lt-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  const up = await call('setup: signup', 'POST', '/auth/v1/signup', { body: { email, password }, count: false });
  const token = up.data?.access_token;
  if (!token) throw new Error(`הרשמה בלי כניסה מיידית (${JSON.stringify(up.data).slice(0, 160)}). בדוק ש-Confirm email כבוי ושההרשמה פתוחה, ואל תחרוג ממגבלת הרשמות לשעה.`);
  const fam = await call('setup: create_family', 'POST', '/rest/v1/rpc/create_family', { token, count: false,
    body: { p_family_name: `LOADTEST-${i}`, p_display_name: 'Test', p_birth_year: 2012, p_pin: '1234' } });
  if (!fam.ok) throw new Error(`create_family נכשל: ${JSON.stringify(fam.data).slice(0, 160)}`);
  const prof = await call('setup: profile', 'GET', '/rest/v1/profiles?select=id&limit=1', { token, count: false });
  return { token, familyId: fam.data, profileId: prof.data?.[0]?.id };
}

// מחזור אחד של משתמש: מסך הבית, שמירת סשן, וצ'אט (אותן פעולות כמו האפליקציה)
async function iteration(a) {
  const { token, familyId: fam, profileId: pid } = a;
  await call('home: profiles', 'GET', '/rest/v1/profiles?select=id,display_name,kind,xp&archived=eq.false', { token });
  await call('home: skills', 'GET', '/rest/v1/skill_levels?select=profile_id,skill,level', { token });
  await call('home: progress', 'GET', `/rest/v1/item_progress?select=*&profile_id=eq.${pid}&order=item_id&limit=1000`, { token });
  await call('home: week goal', 'GET', '/rest/v1/family_goals?select=target&limit=1', { token });
  await call('chat: unread poll', 'GET', `/rest/v1/messages?select=id,from_profile_id,to_profile_id,created_at&order=created_at.desc&limit=100`, { token });
  await sleep(rnd(THINK_MS));
  // שמירת סשן (כמו saveSession)
  const sid = crypto.randomUUID();
  await call('session: insert session', 'POST', '/rest/v1/sessions', { token, headers: { Prefer: 'return=minimal' }, body: { id: sid, profile_id: pid, family_id: fam } });
  const items = Array.from({ length: 12 }, (_, k) => ({ profile_id: pid, family_id: fam, item_id: `word:t${rnd(300)}-${k}`, skill: 'vocabulary', reps: 1, state: 1, last_review: new Date().toISOString() }));
  await call('session: upsert progress', 'POST', '/rest/v1/item_progress?on_conflict=profile_id,item_id', { token, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: items });
  await call('session: insert results', 'POST', '/rest/v1/activity_results', { token, headers: { Prefer: 'return=minimal' },
    body: [{ session_id: sid, profile_id: pid, family_id: fam, activity_type: 'word-match', skill: 'vocabulary', items_total: 6, items_correct: 5 }] });
  await call('session: close session', 'PATCH', `/rest/v1/sessions?id=eq.${sid}`, { token, headers: { Prefer: 'return=minimal' }, body: { ended_at: new Date().toISOString(), xp_earned: 30 } });
  await sleep(rnd(THINK_MS));
  // צ'אט: שליחה וקריאה
  await call('chat: send', 'POST', '/rest/v1/messages', { token, headers: { Prefer: 'return=minimal' }, body: { family_id: fam, from_profile_id: pid, to_profile_id: null, body: 'load test hello' } });
  await call('chat: list', 'GET', '/rest/v1/messages?select=id,from_profile_id,to_profile_id,body,correction,created_at&to_profile_id=is.null&order=created_at.desc&limit=100', { token });
  await sleep(rnd(THINK_MS));
}

async function main() {
  console.log(`Spark load test: ${VUS} משתמשים וירטואליים, ${ACCOUNTS} חשבונות, ${DURATION_S} שניות, מול ${URL_BASE}`);
  const accounts = [];
  for (let i = 1; i <= ACCOUNTS; i++) { accounts.push(await setupAccount(i)); process.stdout.write(`חשבון ${i}/${ACCOUNTS} מוכן\r`); await sleep(400); }
  console.log('\nמתחיל עומס...');
  const end = Date.now() + DURATION_S * 1000; const t0 = Date.now();
  await Promise.all(Array.from({ length: VUS }, async (_, v) => { const a = accounts[v % accounts.length]; await sleep(rnd(2000)); while (Date.now() < end) await iteration(a); }));
  const secs = (Date.now() - t0) / 1000;
  let total = 0; let errs = 0; let worst = 0;
  console.log('\nבקשה'.padEnd(28), 'מס׳'.padStart(6), 'p50'.padStart(7), 'p95'.padStart(7), 'p99'.padStart(7), 'שגיאות'.padStart(8));
  for (const [name, s] of [...stats].sort()) {
    total += s.ms.length; errs += s.errors; worst = Math.max(worst, pct(s.ms, 95));
    console.log(name.padEnd(28), String(s.ms.length).padStart(6), String(Math.round(pct(s.ms, 50))).padStart(7), String(Math.round(pct(s.ms, 95))).padStart(7), String(Math.round(pct(s.ms, 99))).padStart(7), String(s.errors).padStart(8));
  }
  const rate = total ? (errs / total) * 100 : 0;
  console.log(`\nסה"כ ${total} בקשות ב-${secs.toFixed(0)} שניות (${(total / secs).toFixed(1)} בקשות/שנייה), שגיאות: ${errs} (${rate.toFixed(2)}%), p95 הכי איטי: ${Math.round(worst)}ms`);
  console.log(rate < 1 && worst < 1500 ? 'תוצאה: עובר (שגיאות מתחת ל-1%, p95 מתחת ל-1.5 שניות)' : 'תוצאה: דורש תשומת לב (שגיאות מעל 1% או p95 מעל 1.5 שניות)');
  console.log('לניקוי נתוני הבדיקה: tools/loadtest/cleanup.sql ב-SQL Editor');
}
main().catch((e) => { console.error('הבדיקה נעצרה:', e.message); process.exit(1); });
