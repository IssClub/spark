// data.js — קריאה וכתיבה של נתוני הלמידה ב-Supabase (כל הפעולות מוגנות ב-RLS לפי משפחה).
import { supabase, run } from './supabase.js';
import { session } from './auth.js';

const familyId = () => session.member.family_id;
const PAGE = 1000;

/** כל ההתקדמות של פרופיל, כ-Map לפי item_id (key של הפריט). */
export async function loadProgress(profileId) {
  const map = new Map();
  for (let from = 0; ; from += PAGE) {
    const rows = await run(
      supabase.from('item_progress').select('*').eq('profile_id', profileId).order('item_id').range(from, from + PAGE - 1),
    );
    for (const r of rows) map.set(r.item_id, r);
    if (rows.length < PAGE) break;
  }
  return map;
}

/** רמות המיומנויות של פרופיל: { skill: { level, confidence } }. */
export async function loadSkills(profileId) {
  const rows = await run(supabase.from('skill_levels').select('skill, level, confidence').eq('profile_id', profileId));
  return Object.fromEntries(rows.map((r) => [r.skill, { level: Number(r.level), confidence: Number(r.confidence) }]));
}

/**
 * שומר סשן שהסתיים. payload:
 *   profileId, startedAt, xpEarned, summary,
 *   results[]   { activity_type, skill, level_at_time, items_total, items_correct, avg_response_ms, self_rating, details }
 *   itemRows[]  { item_id, skill, ...שדות ts-fsrs }
 *   skills[]    { skill, level, confidence }
 *   profile     { xp, current_streak, best_streak, streak_freezes, last_active_date }
 * בטוח לקריאה חוזרת אחרי כשל: כל חלק מסומן ב-payload.saved ולא נשמר פעמיים.
 */
export async function saveSession(payload) {
  const saved = (payload.saved ||= {});
  const fam = familyId();
  const pid = payload.profileId;

  if (!payload.sessionId) {
    const row = await run(supabase.from('sessions')
      .insert({ profile_id: pid, family_id: fam, started_at: payload.startedAt }).select('id').single());
    payload.sessionId = row.id;
  }

  if (!saved.items && payload.itemRows.length) {
    await run(supabase.from('item_progress').upsert(
      payload.itemRows.map((r) => ({ ...r, profile_id: pid, family_id: fam })),
      { onConflict: 'profile_id,item_id' },
    ));
    saved.items = true;
  }
  if (!saved.results && payload.results.length) {
    await run(supabase.from('activity_results').insert(
      payload.results.map((r) => ({ ...r, session_id: payload.sessionId, profile_id: pid, family_id: fam })),
    ));
    saved.results = true;
  }
  if (!saved.skills && payload.skills.length) {
    await run(supabase.from('skill_levels').upsert(
      payload.skills.map((s) => ({ ...s, profile_id: pid, family_id: fam })),
      { onConflict: 'profile_id,skill' },
    ));
    saved.skills = true;
  }
  if (!saved.session) {
    await run(supabase.from('sessions').update({
      ended_at: new Date().toISOString(), xp_earned: payload.xpEarned, summary: payload.summary,
    }).eq('id', payload.sessionId));
    saved.session = true;
  }
  if (!saved.profile) {
    await run(supabase.from('profiles').update(payload.profile).eq('id', pid));
    const local = session.profiles.find((p) => p.id === pid);
    if (local) Object.assign(local, payload.profile);
    if (session.skills[pid]) for (const s of payload.skills) session.skills[pid][s.skill] = s.level;
    saved.profile = true;
  }
}

/** שומר תוצאות מבחן מיקום: רמה לכל מיומנות, ו-placement_done = true. בטוח לקריאה חוזרת. */
export async function savePlacement(profileId, levels) {
  const fam = familyId();
  const rows = Object.entries(levels).map(([skill, level]) => ({
    profile_id: profileId, family_id: fam, skill, level: Math.round(level * 100) / 100, confidence: 0.5,
  }));
  await run(supabase.from('skill_levels').upsert(rows, { onConflict: 'profile_id,skill' }));
  await run(supabase.from('profiles').update({ placement_done: true }).eq('id', profileId));
  const local = session.profiles.find((p) => p.id === profileId);
  if (local) local.placement_done = true;
  session.skills[profileId] = { ...levels };
}

/** נתונים גולמיים לדוח השבועי של כל הפרופילים במשפחה. */
export async function loadReportData(weekStart) {
  const since = weekStart.toISOString();
  const [sessions, results, skills] = await Promise.all([
    run(supabase.from('sessions').select('profile_id, started_at, ended_at, xp_earned').gte('started_at', since).limit(2000)),
    run(supabase.from('activity_results').select('profile_id, skill, items_total, items_correct, self_rating, created_at').gte('created_at', since).limit(5000)),
    run(supabase.from('skill_levels').select('profile_id, skill, level')),
  ]);
  const progress = [];
  for (let from = 0; ; from += PAGE) {
    const rows = await run(
      supabase.from('item_progress').select('profile_id, item_id, reps, lapses, difficulty, last_review').order('profile_id').order('item_id').range(from, from + PAGE - 1),
    );
    progress.push(...rows);
    if (rows.length < PAGE) break;
  }
  return { sessions, results, skills, progress };
}
