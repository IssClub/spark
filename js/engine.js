// engine.js — מנוע ההתאמה: לוגיקה טהורה, בלי DOM ובלי רשת (נבדק ב-tests/).
// ספריית ts-fsrs מוזרקת מבחוץ (js/srs.js), כדי שאפשר יהיה לבדוק את זה ב-Node.

export const LEVEL_MIN = 1;
export const LEVEL_MAX = 5.99;
export const clampLevel = (x) => Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, x));

// ---------- כללי התאמת רמה (SPEC §6, ניתנים לכיול) ----------
export const RULES = { up: 0.15, down: -0.10, upAbove: 0.85, downBelow: 0.60, minAnswers: 3 };

/**
 * אחרי פעילות: האם לעלות/להישאר/לרדת. הביצועים קובעים כשהם סותרים את הדירוג העצמי.
 * מחזיר { level, delta, outcome: 'up'|'stay'|'down', conflict }
 */
export function adjustLevel(level, { correct, total, selfRating }) {
  if (!total || total < RULES.minAnswers) return { level, delta: 0, outcome: 'stay', conflict: false };
  const accuracy = correct / total;
  let delta = 0;
  if (selfRating === 'hard' || accuracy < RULES.downBelow) delta = RULES.down;
  else if (accuracy > RULES.upAbove) delta = RULES.up;
  const conflict = (selfRating === 'easy' && accuracy < RULES.downBelow);
  const next = clampLevel(Math.round((level + delta) * 100) / 100);
  return { level: next, delta: next - level, outcome: delta > 0 ? 'up' : delta < 0 ? 'down' : 'stay', conflict };
}

/** ההסבר שהילד רואה אחרי הדירוג העצמי, לפי הביצועים בפועל (שני סיגנלים). */
export function ratingMessage(selfRating, { outcome, conflict }) {
  if (selfRating === 'hard') return 'קיבלתי. נחזור על המילים האלה מחר ונוריד קצת את הקצב, עד שזה ירגיש טבעי.';
  if (selfRating === 'easy') {
    if (conflict) return 'אמרת שהיה קל, אבל היו כמה טעויות. נחזור עליהן מחר, ובינתיים לא נעלה רמה.';
    if (outcome === 'up') return 'מעולה! הצלחת בהכול וגם הרגשת שזה קל. מחר נעלה קצת את הרמה.';
    return 'שמעתי שהיה קל. נמשיך ונראה אם אפשר להעלות רמה בקרוב.';
  }
  if (outcome === 'up') return 'הלך לך מצוין! מחר נתקדם קצת.';
  if (outcome === 'down') return 'נחזק מחר את המילים שהיו קשות, בלי לחץ.';
  return 'יופי! זו בדיוק הרמה הנכונה, ממשיכים בקצב הזה.';
}

export const confidenceAfter = (conf, answers) => Math.min(1, Math.round((conf + 0.02 * answers) * 100) / 100);

// ---------- XP ----------
export const XP = { perCorrect: 5, completion: 20, teach: 5 };
export const xpFor = (correct) => correct * XP.perCorrect + XP.completion;

// ---------- חזרה מרווחת (ts-fsrs) ----------
export const SLOW_MS = 8000;
export const FAST_MS = 3000;

export function createSrs(lib, { retention = 0.9 } = {}) {
  const scheduler = lib.fsrs(lib.generatorParameters({ request_retention: retention, enable_fuzz: true }));

  /** מיפוי תוצאה + דירוג עצמי ל-Again/Hard/Good/Easy. */
  function ratingFor({ correct, ms, selfRating }) {
    const R = lib.Rating;
    if (!correct) return R.Again;
    if (selfRating === 'hard' || (ms != null && ms > SLOW_MS)) return R.Hard;
    if (selfRating === 'easy' && ms != null && ms < FAST_MS) return R.Easy;
    return R.Good;
  }

  /** מקבל שורת item_progress (או null לפריט חדש) ודירוג; מחזיר את השדות לשמירה. */
  function review(row, rating, now = new Date()) {
    const card = row
      ? {
          due: new Date(row.due), stability: row.stability, difficulty: row.difficulty,
          elapsed_days: row.elapsed_days ?? 0, scheduled_days: row.scheduled_days,
          learning_steps: row.learning_steps, reps: row.reps, lapses: row.lapses, state: row.state,
          last_review: row.last_review ? new Date(row.last_review) : undefined,
        }
      : lib.createEmptyCard(now);
    const { card: n } = scheduler.next(card, now, rating);
    return {
      due: n.due.toISOString(), stability: n.stability, difficulty: n.difficulty, elapsed_days: 0,
      scheduled_days: n.scheduled_days, learning_steps: n.learning_steps, reps: n.reps,
      lapses: n.lapses, state: n.state, last_review: (n.last_review || now).toISOString(),
    };
  }
  return { ratingFor, review };
}

// ---------- רצף ימים "רך" עם הקפאות ----------
export const MAX_FREEZES = 3;
export const STREAK_FOR_FREEZE = 7; // כל 7 ימים ברצף מרוויחים הקפאה

export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const dayNum = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; };

/**
 * מעדכן רצף אחרי סשן שהושלם היום.
 * ימים שהוחמצו נגבים מההקפאות; אם אין מספיק, הרצף מתחיל מחדש.
 */
export function nextStreak({ last_active_date, current_streak, best_streak, streak_freezes }, today) {
  let streak = current_streak;
  let freezes = streak_freezes;
  if (last_active_date === today) return { current_streak: streak, best_streak, streak_freezes: freezes, last_active_date: today };
  if (!last_active_date) streak = 1;
  else {
    const missed = dayNum(today) - dayNum(last_active_date) - 1;
    if (missed <= 0) streak += 1;
    else if (missed <= freezes) { freezes -= missed; streak += 1; }
    else streak = 1;
  }
  if (streak > 0 && streak % STREAK_FOR_FREEZE === 0 && freezes < MAX_FREEZES) freezes += 1;
  return { current_streak: streak, best_streak: Math.max(best_streak, streak), streak_freezes: freezes, last_active_date: today };
}

// ---------- הרכבת סשן ----------
export const PLAN_SIZES = { review: 6, newWords: 4, newLetters: 2, challenge: 6 };

const shuffled = (arr, rng) => arr.map((v) => [rng(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

/** בוחר פעילות מהקטלוג לפי סוג תוכן ורמה, ונמנע מחזרה על פעילויות שכבר נבחרו. */
export function pickActivity(activities, { kind, level, exclude = new Set(), rng = Math.random }) {
  const fits = activities.filter((a) => a.kinds.includes(kind) && level >= a.minLevel && level < a.maxLevel);
  const fresh = fits.filter((a) => !exclude.has(a.id));
  const pool = fresh.length ? fresh : fits;
  if (!pool.length) return null;
  let r = rng() * pool.reduce((s, a) => s + a.weight, 0);
  for (const a of pool) { r -= a.weight; if (r <= 0) return a; }
  return pool[pool.length - 1];
}

/**
 * מרכיב סשן של כ-10 דקות: ~40% חזרה, ~30% חדש, ~30% אתגר.
 *   skills:   { phonics: 1.2, vocabulary: 1.5, ... }  רמה לכל מיומנות
 *   progress: Map(key -> שורת item_progress)
 *   items:    כל פריטי התוכן (js/content.js)
 * מחזיר { steps, counts, empty }. כל צעד הוא learn (כרטיסי לימוד) או play (פעילות).
 */
export function buildPlan({ skills, progress, items, activities, now = new Date(), rng = Math.random, sizes = PLAN_SIZES }) {
  const levelOf = (skill) => skills[skill] ?? 1;

  // 1. חזרה: פריטים שהגיע זמנם, הכי מאוחרים קודם
  const review = items
    .filter((it) => { const r = progress.get(it.key); return r && r.reps > 0 && new Date(r.due) <= now; })
    .sort((a, b) => new Date(progress.get(a.key).due) - new Date(progress.get(b.key).due))
    .slice(0, sizes.review);

  // 2. חדש: אותיות לפי סדר, מילים מנושאים שונים לגיוון
  const unseen = (it) => !progress.has(it.key) && it.level <= Math.floor(levelOf(it.skill));
  const newLetters = levelOf('phonics') < 2
    ? items.filter((it) => it.kind === 'letter' && unseen(it)).sort((a, b) => a.order - b.order).slice(0, sizes.newLetters)
    : [];
  // מילים חדשות: הכי קרובות לרמה של הלומד קודם. יורדים לרמה נמוכה יותר רק כשאין מספיק קרוב.
  const dist = (it) => Math.floor(levelOf(it.skill)) - it.level;
  const candidates = items.filter((x) => x.kind === 'word' && unseen(x));
  let near = [];
  for (const d of [...new Set(candidates.map(dist))].sort((a, b) => a - b)) {
    near = near.concat(candidates.filter((x) => dist(x) === d));
    if (near.length >= sizes.newWords * 3) break;
  }
  const byTopic = new Map();
  for (const it of near) {
    if (!byTopic.has(it.topic)) byTopic.set(it.topic, []);
    byTopic.get(it.topic).push(it);
  }
  const newWords = [];
  const queues = shuffled([...byTopic.values()], rng);
  for (let round = 0; newWords.length < sizes.newWords && queues.some((q) => q.length > round); round++) {
    for (const q of queues) { if (q[round] && newWords.length < sizes.newWords) newWords.push(q[round]); }
  }
  const fresh = [...newLetters, ...newWords];

  // 3. אתגר: תערובת של מה שחזר ומה שחדש, ואם חסר, פריטים שכבר מוכרים
  let pool = [...new Set([...review, ...fresh])];
  if (pool.length < sizes.challenge) {
    const known = items.filter((it) => progress.has(it.key) && !pool.includes(it));
    pool = pool.concat(shuffled(known, rng).slice(0, sizes.challenge - pool.length));
  }
  const challenge = shuffled(pool, rng).slice(0, sizes.challenge);

  // 4. צעדים: כל צעד משחק מכיל פריטים מסוג אחד
  const steps = [];
  const used = new Set();
  const group = (list) => {
    const m = new Map();
    for (const it of list) { if (!m.has(it.kind)) m.set(it.kind, []); m.get(it.kind).push(it); }
    return [...m.entries()];
  };
  const addPlay = (role, list) => {
    for (const [kind, group_] of group(list)) {
      const level = levelOf(group_[0].skill);
      const activity = pickActivity(activities, { kind, level, exclude: used, rng });
      if (!activity) continue;
      used.add(activity.id);
      steps.push({ type: 'play', role, activity: activity.id, kind, items: group_ });
    }
  };
  if (fresh.length) steps.push({ type: 'learn', items: fresh });
  if (review.length) addPlay('review', review);
  if (fresh.length) addPlay('new', fresh);
  if (challenge.length >= 2) addPlay('challenge', challenge);

  return {
    steps,
    counts: { review: review.length, new: fresh.length, challenge: challenge.length },
    empty: steps.length === 0,
  };
}

// ---------- מבחן מיקום אדפטיבי ----------
/** רמת פתיחה לפי גיל: עד 9 → 1, 10–11 → 2, 12 ומעלה → 3. */
export function startLevelForAge(age) {
  if (age <= 9) return 1;
  if (age <= 11) return 2;
  return 3;
}

const PLACEMENT_STEPS = [1, 1, 0.5]; // גודל הצעד אחרי כל תשובה: גדול בהתחלה, קטן אחר כך

/**
 * מבחן מיקום: לכל מיומנות "חוקרים" רמה. תשובה נכונה מעלה את השאלה הבאה, טעות מורידה.
 *   bank: שאלות { id, skill, level 1–5, ... }
 * next() מחזיר את השאלה הבאה (או null כשנגמר); record(q, correct) מעדכן; result() מחזיר רמה לכל מיומנות.
 * שלוש שאלות לכל מיומנות. שאלה רביעית רק אם כל התשובות היו נכונות או כולן שגויות (עוד לא "מצאנו" את הרמה).
 */
export function createPlacement({ bank, startLevel, rng = Math.random, base = 3, max = 4 }) {
  const skills = [...new Set(bank.map((q) => q.skill))];
  const order = skills.map((s) => [rng(), s]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  const st = Object.fromEntries(skills.map((s) => [s, { probe: startLevel, count: 0, correct: 0, asked: new Set() }]));

  const needsMore = (s) => {
    const x = st[s];
    if (x.count < base) return true;
    if (x.count >= max) return false;
    return (x.correct === x.count && x.probe < 5.5) || (x.correct === 0 && x.probe > 1);
  };

  function questionFor(skill) {
    const x = st[skill];
    const target = Math.min(5, Math.max(1, Math.round(x.probe)));
    return bank
      .filter((q) => q.skill === skill && !x.asked.has(q.id))
      .sort((a, b) => Math.abs(a.level - target) - Math.abs(b.level - target) || a.level - b.level)[0] || null;
  }

  return {
    next() {
      const pending = order.filter((s) => needsMore(s) && questionFor(s));
      if (!pending.length) return null;
      const fewest = Math.min(...pending.map((s) => st[s].count));
      return questionFor(pending.find((s) => st[s].count === fewest));
    },
    record(q, correct) {
      const x = st[q.skill];
      const step = PLACEMENT_STEPS[Math.min(x.count, PLACEMENT_STEPS.length - 1)];
      x.asked.add(q.id);
      x.count += 1;
      if (correct) x.correct += 1;
      x.probe = Math.round((x.probe + (correct ? step : -step)) * 100) / 100;
    },
    result() {
      return Object.fromEntries(skills.map((s) => [s, clampLevel(st[s].probe)]));
    },
    /** 0..1, לפס ההתקדמות (מניח את המינימום, ומתעדכן כשנוספות שאלות). */
    progress() {
      const done = skills.reduce((n, s) => n + st[s].count, 0);
      const expected = skills.reduce((n, s) => n + Math.max(st[s].count, base) + (st[s].count >= base && needsMore(s) ? 1 : 0), 0);
      return expected ? done / expected : 1;
    },
  };
}
