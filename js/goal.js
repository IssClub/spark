// goal.js — מטרה משפחתית שבועית: כמה תשובות נכונות המשפחה צוברת ביחד בשבוע (ראשון עד שבת). לוגיקה טהורה.
import { weekRange } from './report.js';

export const GOAL_BONUS_XP = 30;
export const PER_LEARNER = 100; // ברירת מחדל: 100 תשובות נכונות לכל לומד בשבוע
export const GOAL_STEP = 50;

/** תאריך תחילת השבוע (ראשון) כ-YYYY-MM-DD, כפי שנשמר ב-family_goals.week_start. */
export function weekKey(now = new Date()) {
  const s = weekRange(now).start;
  return `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}-${String(s.getDate()).padStart(2, '0')}`;
}

export const defaultTarget = (learners) => PER_LEARNER * Math.max(1, learners);

/** rows: שורות activity_results של השבוע ({profile_id, items_correct}). מחזיר { total, byProfile }. */
export function sumCorrect(rows) {
  const byProfile = {};
  for (const r of rows) byProfile[r.profile_id] = (byProfile[r.profile_id] || 0) + (r.items_correct || 0);
  return { total: Object.values(byProfile).reduce((a, b) => a + b, 0), byProfile };
}

/** מצב המטרה להצגה: אחוז (עד 100), הושגה?, כמה נשאר, והתורמים לפי סדר יורד. */
export function goalStatus(target, { total, byProfile }) {
  const t = Math.max(1, target);
  const top = Object.entries(byProfile).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, n }));
  return { target: t, total, pct: Math.min(100, Math.round((total / t) * 100)), done: total >= t, left: Math.max(0, t - total), top };
}

/** הבונוס מגיע רק למי שתרם, ורק פעם אחת בשבוע. */
export const bonusDue = (status, myCount, claimed) => status.done && myCount > 0 && !claimed;
