// auth.js — מצב ההתחברות והמשפחה, וגישה לנתוני הפרופילים.
import { supabase, run } from './supabase.js';

const ACTIVE_KEY = 'spark.activeProfile';

/** המצב הנוכחי של האפליקציה (נטען מהשרת). */
export const session = {
  user: null,      // משתמש Supabase (ההורה המחובר במכשיר)
  member: null,    // { family_id, role } או null אם אין משפחה
  familyName: '',
  profiles: [],    // פרופילים לא מאורכבים
  skills: {},      // profile_id -> { skill: רמה }
  guest: false,    // מצב אורח: הכול בזיכרון, בלי שרת (js/guest.js)
};

export async function restoreSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  session.user = data.session?.user ?? null;
  return session.user;
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  session.user = data.user;
}

/**
 * הרשמת הורה חדש. מחזיר { exists } אם האימייל כבר רשום, או { needsConfirm } אם נשלח מייל אימות
 * (כשהאימות כבוי ב-Supabase נכנסים ישר: needsConfirm=false).
 */
export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { emailRedirectTo: location.origin + location.pathname },
  });
  if (error) throw error;
  // כשהאימייל כבר רשום Supabase לא מחזיר שגיאה (נגד ניחוש כתובות), אלא משתמש בלי זהויות
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) return { exists: true };
  if (data.session) { session.user = data.user; return { needsConfirm: false }; }
  return { needsConfirm: true };
}

/** שולח מייל איפוס סיסמה. לא חושף אם האימייל רשום (המסך מציג תמיד את אותה הודעה). */
export async function requestPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) throw error;
}

/** מתחבר עם האסימונים מקישור האיפוס, כדי שאפשר יהיה להגדיר סיסמה חדשה. */
export async function startRecovery({ access_token, refresh_token }) {
  const { data, error } = await supabase.auth.setSession({ access_token, refresh_token });
  if (error) throw error;
  session.user = data.user;
}

export async function setNewPassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

/**
 * הצטרפות ילד בקישור הזמנה: כניסה אנונימית ואז מימוש הקוד (קושר את החשבון לפרופיל).
 * כשל במימוש מוחק את החשבון האנונימי שנוצר.
 */
export async function redeemInvite(token) {
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  session.user = data.user;
  try {
    const { error: e2 } = await supabase.rpc('redeem_child_invite', { p_token: token });
    if (e2) throw e2;
  } catch (e) {
    try { await supabase.auth.signOut(); } catch { /* ok */ }
    session.user = null;
    throw e;
  }
}

export async function signOut() {
  try { await supabase.auth.signOut(); } catch (e) { /* ממשיכים ומנקים מקומית */ }
  session.user = null;
  session.member = null;
  session.familyName = '';
  session.profiles = [];
  session.skills = {};
  session.guest = false;
  localStorage.removeItem(ACTIVE_KEY);
}

/** טוען את חברות המשפחה של המשתמש המחובר (null אם עדיין אין משפחה). */
export async function loadFamily() {
  session.member = await run(
    supabase.from('family_members').select('family_id, role').eq('user_id', session.user.id).maybeSingle(),
  );
  if (session.member) {
    const fam = await run(supabase.from('families').select('name').eq('id', session.member.family_id).single());
    session.familyName = fam.name;
  }
  return session.member;
}

export async function loadProfiles() {
  const profiles = await run(
    supabase.from('profiles')
      .select('id, display_name, birth_year, avatar, kind, xp, current_streak, best_streak, streak_freezes, last_active_date, placement_done, linked_user_id')
      .eq('archived', false)
      .order('created_at'),
  );
  const levels = await run(supabase.from('skill_levels').select('profile_id, skill, level'));
  session.profiles = profiles;
  session.skills = {};
  for (const row of levels) (session.skills[row.profile_id] ||= {})[row.skill] = Number(row.level);
  return profiles;
}

export const isAdmin = () => session.member?.role === 'admin';
/** חשבון ילד (נכנס בקישור הזמנה): רואה רק את הפרופיל שלו. */
export const isChild = () => session.member?.role === 'child';

/** רמה כללית (מספר שלם 1–5) לתצוגה: ממוצע המיומנויות, מעוגל כלפי מטה. */
export function overallLevel(profileId) {
  const list = Object.values(session.skills[profileId] || {});
  if (!list.length) return 1;
  const avg = list.reduce((a, b) => a + b, 0) / list.length;
  return Math.min(5, Math.max(1, Math.floor(avg)));
}

// ---------- הפרופיל הפעיל במכשיר ----------
export function getActiveProfile() {
  const id = localStorage.getItem(ACTIVE_KEY);
  return session.profiles.find((p) => p.id === id) || null;
}
export const setActiveProfile = (id) => localStorage.setItem(ACTIVE_KEY, id);
export const clearActiveProfile = () => localStorage.removeItem(ACTIVE_KEY);
