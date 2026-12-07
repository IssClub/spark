// report.js — חישוב הדוח השבועי למסך הורה. לוגיקה טהורה, בלי DOM ובלי רשת (נבדק ב-tests/).
import { SKILLS, SKILL_LABELS } from './constants.js';

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** שבוע ישראלי: מיום ראשון 00:00 (שעון מקומי) עד יום ראשון הבא. */
export function weekRange(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 1);
  const f = (d) => `${d.getDate()}.${d.getMonth() + 1}`;
  return { start, end, label: `${f(start)} – ${f(last)}` };
}

const MAX_SESSION_MIN = 30; // סשן שננטש פתוח לא נספר כשעות

/**
 * profile: {display_name}; sessions/results/progress: שורות מהמסד של הפרופיל הזה;
 * skills: { skill: רמה }; labelOf(itemId) מחזיר שם להצגה או null.
 */
export function buildReport({ profile, sessions, results, progress, skills, labelOf, now = new Date() }) {
  const { start, end, label } = weekRange(now);
  const inWeek = (iso) => iso && new Date(iso) >= start && new Date(iso) < end;

  const weekSessions = sessions.filter((s) => inWeek(s.started_at));
  const days = new Set(weekSessions.map((s) => dayKey(new Date(s.started_at)))).size;
  const minutes = Math.round(weekSessions.reduce((sum, s) => {
    if (!s.ended_at) return sum;
    const m = (new Date(s.ended_at) - new Date(s.started_at)) / 60000;
    return sum + Math.min(MAX_SESSION_MIN, Math.max(0, m));
  }, 0));
  const xp = weekSessions.reduce((n, s) => n + (s.xp_earned || 0), 0);

  const newWords = progress.filter((r) => String(r.item_id).startsWith('word:') && r.reps === 1 && inWeek(r.last_review)).length;

  const weekResults = results.filter((r) => inWeek(r.created_at));
  const total = weekResults.reduce((n, r) => n + r.items_total, 0);
  const correct = weekResults.reduce((n, r) => n + r.items_correct, 0);
  const accuracy = total ? correct / total : null;

  const levels = SKILLS.map((s) => ({ skill: s, level: skills[s] ?? 1 }));
  const max = Math.max(...levels.map((l) => l.level));
  const min = Math.min(...levels.map((l) => l.level));
  const skillBars = levels.map((l) => ({
    skill: l.skill, name: SKILL_LABELS[l.skill], level: l.level,
    pct: Math.round(((Math.min(6, l.level) - 1) / 5) * 100),
    tone: max !== min && l.level === max ? 'good' : max !== min && l.level === min ? 'weak' : 'mid',
  }));

  const hardWords = progress
    .filter((r) => r.lapses > 0)
    .sort((a, b) => b.lapses - a.lapses || b.difficulty - a.difficulty)
    .map((r) => labelOf(r.item_id))
    .filter(Boolean)
    .slice(0, 8);

  return { range: { label }, days, minutes, xp, newWords, accuracy, skills: skillBars, hardWords, insight: insightFor({ profile, weekResults, days, accuracy, skillBars }) };
}

function insightFor({ profile, weekResults, days, accuracy, skillBars }) {
  const name = profile.display_name;
  if (!days) return { tone: 'note', text: `לא היה תרגול השבוע. מספיקות 10 דקות ביום כדי להתקדם.` };

  // סתירה בין דירוג עצמי "קל" לביצועים בפועל (שני הסיגנלים של Spark)
  const easy = {};
  for (const r of weekResults.filter((x) => x.self_rating === 'easy')) {
    const e = (easy[r.skill] ||= { correct: 0, total: 0 });
    e.correct += r.items_correct; e.total += r.items_total;
  }
  const conflict = Object.entries(easy)
    .filter(([, e]) => e.total >= 4 && e.correct / e.total < 0.6)
    .sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total)[0];
  if (conflict) {
    const [skill, e] = conflict;
    const pct = Math.round((e.correct / e.total) * 100);
    return { tone: 'note', text: `בתרגול ${SKILL_LABELS[skill]} סומן "קל", אבל אחוז ההצלחה היה ${pct}% בלבד. לכן Spark לא העלה את הרמה, והמשיך לחזק את ${SKILL_LABELS[skill]} השבוע.` };
  }
  if (accuracy !== null && accuracy >= 0.85) {
    return { tone: 'good', text: `שבוע מצוין! ${name} ענה נכון על ${Math.round(accuracy * 100)}% מהשאלות, ו-Spark מעלה את הרמה בהדרגה.` };
  }
  const weak = skillBars.find((s) => s.tone === 'weak');
  if (weak) return { tone: 'note', text: `המיומנות החלשה ביותר כרגע היא ${weak.name} (רמה ${weak.level.toFixed(1)}). Spark נותן לה עדיפות בתרגול הקרוב.` };
  return { tone: 'note', text: `${name} מתקדם יפה. Spark ממשיך להתאים את הרמה בכל מיומנות.` };
}
