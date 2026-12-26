// data.js — קריאה וכתיבה של נתוני הלמידה ב-Supabase (כל הפעולות מוגנות ב-RLS לפי משפחה).
import { supabase, run } from './supabase.js';
import { session } from './auth.js';
import { isGuest, guestStore, guestSaveSession, guestSavePlacement } from './guest.js';
import { createOutbox, newId, pending, MAX_ATTEMPTS } from './outbox.js';
import { RESET_PROFILE_FIELDS, RESET_SKILL, RESET_TABLES, localKeysFor } from './usage-reset.js';

const familyId = () => session.member.family_id;
const PAGE = 1000;
const outbox = createOutbox(typeof localStorage !== 'undefined' ? localStorage : null);
const inflight = new Set(); // סשנים שנשלחים כרגע (כדי לא לשלוח פעמיים במקביל)

/** כל ההתקדמות של פרופיל, כ-Map לפי item_id (key של הפריט). */
export async function loadProgress(profileId) {
  if (isGuest()) return new Map(guestStore.progress);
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
  if (isGuest()) return structuredClone(guestStore.skills);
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
  if (isGuest()) return guestSaveSession(payload);
  // קודם לתור במכשיר, ורק אחר כך לשרת: אם השמירה נכשלת או שהאפליקציה נסגרת, התוצאות נשלחות בפתיחה הבאה
  payload.outboxId ||= newId();
  payload.familyId ||= familyId();
  payload.queuedAt ||= Date.now();
  outbox.put(payload);
  inflight.add(payload.outboxId);
  try { await runSave(payload, () => outbox.put(payload)); outbox.remove(payload.outboxId); } finally { inflight.delete(payload.outboxId); }
}

/** שולח מחדש סשנים שנשמרו במכשיר ולא הגיעו לשרת. מחזיר כמה נשלחו. נעצר בכשל הראשון (כנראה אין חיבור). */
export async function flushOutbox() {
  if (isGuest() || !session.member) return 0;
  let sent = 0;
  for (const p of pending(outbox.list(), familyId(), inflight)) {
    inflight.add(p.outboxId); p.fromOutbox = true;
    try { await runSave(p, () => outbox.put(p)); outbox.remove(p.outboxId); sent += 1; }
    catch { p.attempts = (p.attempts || 0) + 1; if (p.attempts >= MAX_ATTEMPTS) outbox.remove(p.outboxId); else outbox.put(p); inflight.delete(p.outboxId); break; }
    finally { inflight.delete(p.outboxId); }
  }
  return sent;
}

async function runSave(payload, checkpoint) {
  const saved = (payload.saved ||= {});
  const fam = payload.familyId || familyId();
  const pid = payload.profileId;

  if (!payload.sessionId) {
    const row = await run(supabase.from('sessions')
      .insert({ profile_id: pid, family_id: fam, started_at: payload.startedAt }).select('id').single());
    payload.sessionId = row.id;
    checkpoint();
  }

  if (!saved.items && payload.itemRows.length) {
    await run(supabase.from('item_progress').upsert(
      payload.itemRows.map((r) => ({ ...r, profile_id: pid, family_id: fam })),
      { onConflict: 'profile_id,item_id' },
    ));
    saved.items = true;
    checkpoint();
  }
  if (!saved.results && payload.results.length) {
    await run(supabase.from('activity_results').insert(
      payload.results.map((r) => ({ ...r, session_id: payload.sessionId, profile_id: pid, family_id: fam })),
    ));
    saved.results = true;
    checkpoint();
  }
  if (!saved.skills && payload.skills.length) {
    await run(supabase.from('skill_levels').upsert(
      payload.skills.map((s) => ({ ...s, profile_id: pid, family_id: fam })),
      { onConflict: 'profile_id,skill' },
    ));
    saved.skills = true;
    checkpoint();
  }
  if (!saved.session) {
    await run(supabase.from('sessions').update({
      ended_at: new Date().toISOString(), xp_earned: payload.xpEarned, summary: payload.summary,
    }).eq('id', payload.sessionId));
    saved.session = true;
    checkpoint();
  }
  if (!saved.profile) {
    const local = session.profiles.find((p) => p.id === pid);
    // סשן ישן שנשלח מהתור: לא מורידים XP אם בשרת כבר יש יותר (סשנים חדשים יותר כבר נשמרו)
    const stale = payload.fromOutbox && local && local.xp >= payload.profile.xp;
    if (!stale) await run(supabase.from('profiles').update(payload.profile).eq('id', pid));
    if (local && !stale) Object.assign(local, payload.profile);
    if (session.skills[pid]) for (const s of payload.skills) session.skills[pid][s.skill] = s.level;
    saved.profile = true;
  }
}

/** שומר תוצאות מבחן מיקום: רמה לכל מיומנות, ו-placement_done = true. בטוח לקריאה חוזרת. */
export async function savePlacement(profileId, levels) {
  if (isGuest()) return guestSavePlacement(levels);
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

// ---------- משימות הורה ----------
export async function createTask({ fromProfileId, toProfileId, title, itemIds, dueDate }) {
  await run(supabase.from('parent_tasks').insert({
    family_id: familyId(), created_by_profile_id: fromProfileId, assigned_to_profile_id: toProfileId,
    title, item_ids: itemIds, due_date: dueDate || null,
  }));
}

/** משימות של לומד (ברירת מחדל: פתוחות בלבד). */
export async function listTasks(profileId, statuses = ['open']) {
  if (isGuest()) return [];
  const rows = await run(supabase.from('parent_tasks').select('*').eq('assigned_to_profile_id', profileId).order('created_at').limit(200));
  return rows.filter((t) => statuses.includes(t.status));
}

export async function setTaskStatus(id, status) {
  await run(supabase.from('parent_tasks').update({ status, completed_at: status === 'done' ? new Date().toISOString() : null }).eq('id', id));
}

/** הנתונים שצריך כדי להעריך משימות פתוחות: סשנים ופריטים שתורגלו מאז המשימה הראשונה. */
export async function loadTaskContext(profileId, tasks) {
  if (isGuest()) return { sessions: [], practiced: [] };
  if (!tasks.length) return { sessions: [], practiced: [] };
  const since = tasks.reduce((m, t) => (t.created_at < m ? t.created_at : m), tasks[0].created_at);
  const [sess, practiced] = await Promise.all([
    run(supabase.from('sessions').select('started_at').eq('profile_id', profileId).gte('started_at', since).limit(500)),
    run(supabase.from('item_progress').select('item_id, last_review').eq('profile_id', profileId).gte('last_review', since).limit(1000)),
  ]);
  return { sessions: sess.map((r) => r.started_at), practiced };
}

/** מוסיף XP לפרופיל (בונוס משימה או אתגר) ומעדכן את העותק המקומי. */
export async function awardXp(profileId, amount) {
  const local = session.profiles.find((p) => p.id === profileId);
  const xp = (local?.xp ?? 0) + amount;
  if (isGuest()) { if (local) local.xp = xp; return; }
  await run(supabase.from('profiles').update({ xp }).eq('id', profileId));
  if (local) local.xp = xp;
}

/** המשחקים שהלומד שיחק לאחרונה (החדש ראשון), כדי לסובב בין משחקי ההרחבה. כשל לא עוצר את התרגול. */
export async function loadRecentActivities(profileId) {
  if (isGuest()) return [...guestStore.recent];
  try {
    const rows = await run(supabase.from('activity_results').select('activity_type, created_at').eq('profile_id', profileId).order('created_at', { ascending: false }).limit(60));
    return rows.map((r) => r.activity_type);
  } catch (e) { return []; }
}

// ---------- אתגרים בין אחים ----------
export async function createChallenge({ fromProfileId, toProfileId, itemIds, fromScore }) {
  await run(supabase.from('challenges').insert({
    family_id: familyId(), from_profile_id: fromProfileId, to_profile_id: toProfileId, item_ids: itemIds, from_score: fromScore,
  }));
}

/** אתגרים שקשורים לפרופיל (נשלחו אליו או ממנו), החדשים קודם. */
export async function listChallenges(profileId) {
  if (isGuest()) return { incoming: [], outgoing: [] };
  const [incoming, outgoing] = await Promise.all([
    run(supabase.from('challenges').select('*').eq('to_profile_id', profileId).order('created_at', { ascending: false }).limit(200)),
    run(supabase.from('challenges').select('*').eq('from_profile_id', profileId).order('created_at', { ascending: false }).limit(200)),
  ]);
  return { incoming, outgoing }; // החדשים קודם
}

export async function completeChallenge(id, toScore) {
  await run(supabase.from('challenges').update({ status: 'completed', to_score: toScore, completed_at: new Date().toISOString() }).eq('id', id));
}

export async function declineChallenge(id) {
  await run(supabase.from('challenges').update({ status: 'declined' }).eq('id', id));
}

// ---------- צ'אט משפחתי (messages; to_profile_id ריק = כל המשפחה, אחרת שיחה בין שניים) ----------
const MSG_COLS = 'id, from_profile_id, to_profile_id, body, correction, created_at';

/** 100 ההודעות האחרונות, מהישנה לחדשה. withId ריק = צ'אט משפחתי; אחרת השיחה הפרטית בין meId ל-withId. */
export async function listMessages(meId, withId = null) {
  let q = supabase.from('messages').select(MSG_COLS);
  q = withId
    ? q.or(`and(from_profile_id.eq.${meId},to_profile_id.eq.${withId}),and(from_profile_id.eq.${withId},to_profile_id.eq.${meId})`)
    : q.is('to_profile_id', null);
  const rows = await run(q.order('created_at', { ascending: false }).limit(100));
  return rows.reverse();
}

export async function sendMessage(fromProfileId, toProfileId, body, correction = null) {
  await run(supabase.from('messages').insert({ family_id: familyId(), from_profile_id: fromProfileId, to_profile_id: toProfileId || null, body, correction }));
}

/** מחיקה: מותרת רק למנהל המשפחה (RLS). */
export async function deleteMessage(id) {
  await run(supabase.from('messages').delete().eq('id', id));
}

/** ההודעות האחרונות מאחרים שמיועדות לי (לכל המשפחה או פרטיות אליי), לספירת הודעות חדשות. */
export async function listIncoming(meId) {
  return run(supabase.from('messages').select('id, from_profile_id, to_profile_id, created_at')
    .neq('from_profile_id', meId).or(`to_profile_id.is.null,to_profile_id.eq.${meId}`)
    .order('created_at', { ascending: false }).limit(100));
}

// ---------- מטרה משפחתית שבועית ----------
/** שורת היעד של השבוע (או null). weekKey = YYYY-MM-DD של יום ראשון. */
export async function loadFamilyGoal(weekKey) {
  if (isGuest()) return null;
  const rows = await run(supabase.from('family_goals').select('target').eq('week_start', weekKey).eq('metric', 'correct_answers').limit(1));
  return rows[0] || null;
}

export async function saveFamilyGoal(weekKey, target) {
  await run(supabase.from('family_goals').upsert(
    { family_id: familyId(), week_start: weekKey, metric: 'correct_answers', target },
    { onConflict: 'family_id,week_start,metric' }));
}

/** התשובות הנכונות של כל המשפחה מתחילת השבוע (שורות מקוצרות, לסיכום). */
export async function loadWeekCorrect(weekStart) {
  // סיכום מהשרת לפי פרופיל (עובד גם לחשבון ילד, שאינו רואה תוצאות של אחרים)
  return run(supabase.rpc('family_goal_progress', { p_since: weekStart.toISOString() }));
}

// ---------- מחיקת פרופיל ----------
/** מוחק פרופיל וכל מה שקשור אליו (התקדמות, תוצאות, משימות, הודעות) לצמיתות. רק מנהל המשפחה (RLS). */
export async function deleteProfile(profileId) {
  const rows = await run(supabase.from('profiles').delete().eq('id', profileId).select('id'));
  if (!rows.length) throw new Error('only the family admin can delete'); // RLS מסנן בשקט: 0 שורות = לא נמחק
  const i = session.profiles.findIndex((p) => p.id === profileId);
  if (i >= 0) session.profiles.splice(i, 1);
  delete session.skills[profileId];
}

// ---------- דשבורד מנהל ראשי (תלוי במיגרציה 002) ----------
/** האם המשתמש המחובר הוא מנהל ראשי. כל כשל (למשל המיגרציה עוד לא הורצה) = לא. */
export async function isPlatformAdmin() {
  try { const { data, error } = await supabase.rpc('is_platform_admin'); return !error && data === true; } catch { return false; }
}

/** סיכום שימוש לכל המשפחות (סיכומים בלבד). זורק שגיאה אם אינו מנהל ראשי. */
export async function loadAdminOverview() {
  const { data, error } = await supabase.rpc('admin_usage_overview');
  if (error) throw error;
  return data;
}

// ---------- שליטה ידנית של ההורה ברמה ----------
/** קובע רמה למיומנות של פרופיל (1.00 עד 5.99) ומעדכן את העותק המקומי. */
export async function setSkillLevel(profileId, skill, level) {
  const value = Math.min(5.99, Math.max(1, Math.round(level * 100) / 100));
  const rows = await run(supabase.from('skill_levels').update({ level: value }).eq('profile_id', profileId).eq('skill', skill).select('skill'));
  if (!rows.length) throw new Error('only the family admin can change levels');
  if (session.skills[profileId]) session.skills[profileId][skill] = value;
  return value;
}

/** מבקש מבחן מיקום מחדש: בכניסה הבאה של הפרופיל התרגול יתחיל במבחן. */
export async function requestPlacementRetest(profileId) {
  const rows = await run(supabase.from('profiles').update({ placement_done: false }).eq('id', profileId).select('id'));
  if (!rows.length) throw new Error('only the family admin can change levels');
  const local = session.profiles.find((p) => p.id === profileId);
  if (local) local.placement_done = false;
}

// ---------- אווטאר ----------
/** שומר את האווטאר שנבחר ("c:<דמות>") ומעדכן את העותק המקומי. */
export async function setAvatar(profileId, avatar) {
  if (isGuest()) { const g = session.profiles.find((p) => p.id === profileId); if (g) g.avatar = avatar; return; }
  const rows = await run(supabase.from('profiles').update({ avatar }).eq('id', profileId).select('id'));
  if (!rows.length) throw new Error('only the family admin can change the avatar');
  const local = session.profiles.find((p) => p.id === profileId);
  if (local) local.avatar = avatar;
}

// ---------- איפוס נתוני תרגול של פרופיל (מנהל משפחה בלבד) ----------
/**
 * מוחק את נתוני התרגול של הפרופיל: התקדמות, תוצאות, סשנים ותגים; מאפס רמות, XP, רצף ומבחן מיקום.
 * הפרופיל נשאר. מנקה גם את הנתונים של הפרופיל במכשיר הזה (סרטונים, תור שליחה, הודעות שנקראו).
 */
export async function resetUsageData(profileId) {
  if (isGuest()) throw new Error('only the family admin can reset');
  if (session.member?.role !== 'admin') throw new Error('only the family admin can reset'); // מחיקת שורות מותרת במסד רק למנהל
  for (const table of RESET_TABLES) await run(supabase.from(table).delete().eq('profile_id', profileId));
  await run(supabase.from('skill_levels').update(RESET_SKILL).eq('profile_id', profileId));
  const rows = await run(supabase.from('profiles').update(RESET_PROFILE_FIELDS).eq('id', profileId).select('id'));
  if (!rows.length) throw new Error('only the family admin can reset');
  const local = session.profiles.find((p) => p.id === profileId);
  if (local) Object.assign(local, RESET_PROFILE_FIELDS);
  if (session.skills[profileId]) for (const k of Object.keys(session.skills[profileId])) session.skills[profileId][k] = RESET_SKILL.level;
  for (const p of outbox.list().filter((x) => x.profileId === profileId)) outbox.remove(p.outboxId);
  try { for (const k of localKeysFor(profileId)) localStorage.removeItem(k); } catch { /* מצב פרטי */ }
}

// ---------- קישור הזמנה לילד (מנהל בלבד) ----------
/** יוצר קוד הזמנה חד-פעמי (תקף 7 ימים) לפרופיל ילד. הקוד מוחזר פעם אחת בלבד. */
export async function createChildInvite(profileId) {
  const { data, error } = await supabase.rpc('create_child_invite', { p_profile_id: profileId });
  if (error) throw error;
  return data;
}

/** מנתק את המכשיר המחובר של הילד (הקישור הבא יתחבר שוב). */
export async function revokeChildAccess(profileId) {
  const { error } = await supabase.rpc('revoke_child_access', { p_profile_id: profileId });
  if (error) throw error;
  const local = session.profiles.find((p) => p.id === profileId);
  if (local) local.linked_user_id = null;
}
