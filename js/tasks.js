// tasks.js — משימות הורה: קידוד בטבלה הקיימת parent_tasks (בלי מיגרציה), והערכת התקדמות. לוגיקה טהורה.
// סוגי משימה:
//   sessions: "N סשנים": מסתיימת אוטומטית כשהילד מסיים N סשנים אחרי יצירת המשימה
//   words:    "לתרגל מילים": מסתיימת כשכל המילים תורגלו אחרי יצירת המשימה (והמנוע מקדים אותן בסשן)
//   free:     משימה חופשית: הילד מסמן "ביצעתי"
// הקידוד נשמר בעמודה item_ids: ['kind:sessions','target:3'] או ['word:because','word:enough'] או ['kind:free'].

export const TASK_XP = 20;

export function encodeTask({ type, target, keys }) {
  if (type === 'sessions') return ['kind:sessions', `target:${target}`];
  if (type === 'words') return [...keys];
  return ['kind:free'];
}

export function parseTask(task) {
  const ids = task.item_ids || [];
  if (ids.includes('kind:sessions')) {
    const t = ids.find((x) => x.startsWith('target:'));
    return { type: 'sessions', target: Number(t?.split(':')[1]) || 1 };
  }
  const keys = ids.filter((x) => !x.startsWith('kind:') && !x.startsWith('target:'));
  if (keys.length) return { type: 'words', keys };
  return { type: 'free' };
}

/**
 * התקדמות: { done, current, total }.
 *   sessionsSince: כמה סשנים הילד סיים מאז שנוצרה המשימה
 *   practicedKeys: Set של מפתחות פריטים שתורגלו מאז שנוצרה המשימה
 */
export function taskProgress(task, { sessionsSince = 0, practicedKeys = new Set() } = {}) {
  const p = parseTask(task);
  if (p.type === 'sessions') return { done: sessionsSince >= p.target, current: Math.min(sessionsSince, p.target), total: p.target };
  if (p.type === 'words') {
    const n = p.keys.filter((k) => practicedKeys.has(k)).length;
    return { done: n === p.keys.length, current: n, total: p.keys.length };
  }
  return { done: false, current: 0, total: 1 };
}

const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
/** "היום", "מחר" או "יום חמישי 12.12". due הוא YYYY-MM-DD. */
export function dueLabel(due, now = new Date()) {
  if (!due) return '';
  const [y, m, d] = due.split('-').map(Number);
  const day = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((day - today) / 86400000);
  if (diff === 0) return 'היום';
  if (diff === 1) return 'מחר';
  if (diff < 0) return `עבר (${d}.${m})`;
  return `יום ${DAYS[day.getDay()]} ${d}.${m}`;
}

/** תאריך יעד (YYYY-MM-DD) לפי בחירה: today | tomorrow | three | weekend (שבת הקרובה). */
export function dueDateFor(choice, now = new Date()) {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const add = { today: 0, tomorrow: 1, three: 3, weekend: (6 - base.getDay() + 7) % 7 }[choice] ?? 0;
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + add);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** כותרת אוטומטית לפי סוג המשימה. */
export function taskTitle({ type, target, words, text }) {
  if (type === 'sessions') return `${target} סשנים`;
  if (type === 'words') return `לתרגל: ${words.slice(0, 5).join(', ')}${words.length > 5 ? '...' : ''}`.slice(0, 100);
  return (text || 'משימה').slice(0, 100);
}

/**
 * מעריך משימה מול הנתונים: ctx = { sessions: [started_at...], practiced: [{ item_id, last_review }] }.
 * רק מה שקרה אחרי יצירת המשימה נחשב.
 */
export function evaluateTask(task, ctx) {
  const since = new Date(task.created_at);
  const sessionsSince = (ctx.sessions || []).filter((t) => new Date(t) >= since).length;
  const practicedKeys = new Set((ctx.practiced || []).filter((r) => r.last_review && new Date(r.last_review) >= since).map((r) => r.item_id));
  return taskProgress(task, { sessionsSince, practicedKeys });
}
