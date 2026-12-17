// engine.js — מנוע ההתאמה: לוגיקה טהורה, בלי DOM ובלי רשת (נבדק ב-tests/).
// ספריית ts-fsrs מוזרקת מבחוץ (js/srs.js), כדי שאפשר יהיה לבדוק את זה ב-Node.

export const LEVEL_MIN = 1;
export const LEVEL_MAX = 5.99;
export const clampLevel = (x) => Math.min(LEVEL_MAX, Math.max(LEVEL_MIN, x));

// ---------- כללי התאמת רמה (SPEC §6, ניתנים לכיול) ----------
// ירידה לפי חומרה: מתחת ל-60% ירידה רגילה; מתחת ל-50% ירידה כפולה ומעלה; מתחת ל-35% ירידה חדה (כדי שמי שנתקע ירד רמה תוך סשנים בודדים)
export const RULES = { up: 0.15, down: -0.10, upAbove: 0.85, downBelow: 0.60, minAnswers: 3, steps: [[0.35, -0.40], [0.50, -0.25]] };

/** כמה להוריד לפי אחוז ההצלחה: 0 אם אין סיבה לרדת. */
export function downDelta(accuracy) {
  for (const [below, delta] of RULES.steps) if (accuracy < below) return delta;
  return accuracy < RULES.downBelow ? RULES.down : 0;
}

/**
 * אחרי פעילות: האם לעלות/להישאר/לרדת. הביצועים קובעים כשהם סותרים את הדירוג העצמי.
 * מחזיר { level, delta, outcome: 'up'|'stay'|'down', conflict }
 */
export function adjustLevel(level, { correct, total, selfRating }) {
  if (!total || total < RULES.minAnswers) return { level, delta: 0, outcome: 'stay', conflict: false };
  const accuracy = correct / total;
  let delta = 0;
  if (selfRating === 'hard' || accuracy < RULES.downBelow) delta = Math.min(RULES.down, downDelta(accuracy));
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
export const PLAN_SIZES = { review: 6, newWords: 6, newLetters: 2, challenge: 10, weak: 3 };

/** מילה "בקושי": טעו בה בעבר ועוד לא התחזקה מספיק (היציבות נמדדת בימים), או שהיא עדיין בלמידה/בלמידה מחדש. */
export const WEAK_STABILITY_DAYS = 8;
export const isWeak = (r) => !!r && r.reps > 0 && ((r.lapses > 0 && r.stability < WEAK_STABILITY_DAYS) || r.state === 1 || r.state === 3);

// מיומנויות נוספות שמתחלפות בין סשנים: בכל סשן נבחרת המיומנות החלשה שיש בה תוכן חדש.
// כל שורה: [סוג תוכן, כמה פריטים חדשים]. הסדר קובע עדיפות בתוך המיומנות.
export const EXTRA_SKILLS = {
  vocabulary: [['opposite', 3], ['scene', 1]],
  writing: [['sentence', 3]],
  grammar: [['grammar', 1], ['mistake', 3], ['verbform', 3], ['degree', 3]],
  reading: [['passage', 1]],
};
const CHALLENGE_KINDS = new Set(['letter', 'word', 'sentence', 'mistake', 'verbform', 'opposite', 'degree']);
const LEARN_KINDS = new Set(['letter', 'word', 'sentence', 'grammar', 'verbform', 'opposite', 'degree']);

/** בחירה אקראית לפי משקל: weighted(list, (x) => משקל, rng). */
function weighted(list, weightOf, rng) {
  let r = rng() * list.reduce((sum, x) => sum + weightOf(x), 0);
  for (const x of list) { r -= weightOf(x); if (r <= 0) return x; }
  return list[list.length - 1];
}

const shuffled = (arr, rng) => arr.map((v) => [rng(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

/** בוחר פעילות מהקטלוג לפי סוג תוכן ורמה, ונמנע מחזרה על פעילויות שכבר נבחרו. */
export function pickActivity(activities, { kind, level, exclude = new Set(), rng = Math.random, prefer, items }) {
  // needs: פעילות שמתאימה רק לפריטים מסוימים (למשל מספרים), ודורשת לפחות שניים כאלה
  const fits = activities.filter((a) => a.kinds.includes(kind) && level >= a.minLevel && level < a.maxLevel
    && (!a.needs || !items || items.filter(a.needs).length >= Math.min(2, items.length)));
  const fresh = fits.filter((a) => !exclude.has(a.id));
  let pool = fresh.length ? fresh : fits;
  const liked = prefer ? pool.filter(prefer) : [];
  if (liked.length) pool = liked; // למשל: בשלב האתגר מעדיפים משחקים מהירים
  if (!pool.length) return null;
  let r = rng() * pool.reduce((s, a) => s + a.weight, 0);
  for (const a of pool) { r -= a.weight; if (r <= 0) return a; }
  return pool[pool.length - 1];
}

/**
 * מרכיב סשן של כ-10 דקות: חזרה, פריטים חדשים (אותיות, מילים, ועוד מיומנות אחת מתחלפת), ואתגר.
 *   skills:   { phonics: 1.2, vocabulary: 1.5, ... }  רמה לכל מיומנות
 *   progress: Map(key -> שורת item_progress)
 *   items:    כל פריטי התוכן (js/content.js)
 * מחזיר { steps, counts, empty }. כל צעד הוא learn (כרטיסי לימוד) או play (פעילות).
 */
export function buildPlan({ skills, progress, items, activities, now = new Date(), rng = Math.random, sizes = PLAN_SIZES, boost = [], recent = [] }) {
  const levelOf = (skill) => skills[skill] ?? 1;
  const dist = (it) => Math.floor(levelOf(it.skill)) - it.level;
  const unseen = (it) => !progress.has(it.key) && it.level <= Math.floor(levelOf(it.skill));

  // 1. חזרה: פריטים שהגיע זמנם, הכי מאוחרים קודם
  //    אם חסר: מילים קשות (גם לפני הזמן, עד שמתחזקות), ואז פריטים מוכרים אחרים. כך הסשן אף פעם לא מסתכם בפריטים החדשים.
  const isKnown = (it) => (progress.get(it.key)?.reps ?? 0) > 0;
  const dueList = items
    .filter((it) => { const r = progress.get(it.key); return r && r.reps > 0 && new Date(r.due) <= now; })
    .sort((a, b) => new Date(progress.get(a.key).due) - new Date(progress.get(b.key).due));
  const dueSet = new Set(dueList);
  const weakList = items.filter((it) => !dueSet.has(it) && isWeak(progress.get(it.key)))
    .sort((a, b) => progress.get(b.key).lapses - progress.get(a.key).lapses || progress.get(a.key).stability - progress.get(b.key).stability);
  const weakSlots = Math.min(sizes.weak ?? 0, weakList.length, sizes.review);
  let review = [...dueList.slice(0, sizes.review - weakSlots), ...weakList.slice(0, weakSlots)];
  review = review.concat(dueList.filter((it) => !review.includes(it)).slice(0, sizes.review - review.length));
  if (review.length < sizes.review) {
    const chosen = new Set(review);
    review = review.concat(shuffled(items.filter((it) => isKnown(it) && !chosen.has(it) && it.kind === 'word'), rng).slice(0, sizes.review - review.length));
  }

  // 2. חדש: הכי קרוב לרמה של הלומד; יורדים לרמה נמוכה רק כשאין מספיק
  const closest = (list, n, { mix = true } = {}) => {
    const out = [];
    for (const d of [...new Set(list.map(dist))].sort((x, y) => x - y)) {
      const group = list.filter((x) => dist(x) === d);
      out.push(...(mix ? shuffled(group, rng) : group));
      if (out.length >= n) break;
    }
    return out.slice(0, n);
  };
  const newLetters = levelOf('phonics') < 2
    ? items.filter((it) => it.kind === 'letter' && unseen(it)).sort((a, b) => a.order - b.order).slice(0, sizes.newLetters)
    : [];

  // מילים חדשות: פיזור רחב. לא לפי סדר הקובץ אלא אקראי, ובכל סשן נושאים שונים:
  // נושאים שהלומד פגש הכי מעט מקבלים עדיפות, ובתוך כל נושא הבחירה אקראית.
  const candidates = items.filter((x) => x.kind === 'word' && unseen(x));
  let near = [];
  for (const d of [...new Set(candidates.map(dist))].sort((a, b) => a - b)) {
    near = near.concat(candidates.filter((x) => dist(x) === d));
    if (near.length >= sizes.newWords * 4) break;
  }
  const seenInTopic = {};
  for (const it of items) if (it.kind === 'word' && progress.has(it.key)) seenInTopic[it.topic] = (seenInTopic[it.topic] || 0) + 1;
  const byTopic = new Map();
  for (const it of shuffled(near, rng)) {
    if (!byTopic.has(it.topic)) byTopic.set(it.topic, []);
    byTopic.get(it.topic).push(it);
  }
  const newWords = [];
  while (newWords.length < sizes.newWords && byTopic.size) {
    // סבב: כל נושא נבחר לפי משקל הפוך למה שכבר נלמד בו, ולוקחים ממנו מילה אחת
    const round = [...byTopic.keys()];
    while (round.length && newWords.length < sizes.newWords) {
      const topic = weighted(round, (t) => 1 / (1 + (seenInTopic[t] || 0)), rng);
      round.splice(round.indexOf(topic), 1);
      const list = byTopic.get(topic);
      newWords.push(list.shift());
      if (!list.length) byTopic.delete(topic);
    }
  }

  // מיומנות נוספת: החלשה ביותר מבין אלה שיש בהן תוכן חדש (משפטים, דקדוק, קריאה)
  const extraOptions = Object.entries(EXTRA_SKILLS)
    .map(([skill, kinds]) => ({ skill, kinds: kinds.map(([kind, n]) => ({ kind, n, list: items.filter((x) => x.kind === kind && unseen(x)) })).filter((k) => k.list.length) }))
    .filter((o) => o.kinds.length);
  let newExtra = [];
  if (extraOptions.length) {
    // בחירה משוקללת: המיומנות החלשה נבחרת הכי הרבה, אבל גם האחרות מקבלות תור. כך כל סוגי התוכן מופיעים.
    const lowest = Math.min(...extraOptions.map((o) => levelOf(o.skill)));
    const pick = weighted(extraOptions, (o) => 1 / (1 + 2 * (levelOf(o.skill) - lowest)), rng);
    // כמה סוגי תוכן באותה מיומנות: בוחרים אחד (תמונה אינטראקטיבית נבחרת בעדיפות כפולה)
    const chosen = weighted(pick.kinds, (k) => (k.kind === 'scene' ? 2 : 1), rng);
    // תמונות אמיתיות קודם, ובתוך הקבוצה הבחירה אקראית (קודם הסצנה הראשונה ברשימה נבחרה תמיד)
    const pool2 = chosen.kind === 'scene' && chosen.list.some((it) => it.photo) ? chosen.list.filter((it) => it.photo) : chosen.list;
    newExtra = closest(pool2, chosen.n, { mix: !['grammar', 'passage', 'verbform', 'degree', 'opposite'].includes(chosen.kind) });
  }
  // מילים ממשימות הורה: מקדימים אותן. מילים שכבר מוכרות נכנסות לחזרה, ומילים חדשות ללימוד
  const boostSet = new Set(boost);
  const boosted = items.filter((it) => boostSet.has(it.key));
  const boostSeen = boosted.filter((it) => progress.has(it.key) && !review.includes(it)).slice(0, 4);
  review = [...boostSeen, ...review];
  const boostNew = boosted.filter((it) => !progress.has(it.key)).slice(0, 4);
  const fresh = [...new Set([...boostNew, ...newLetters, ...newWords, ...newExtra])];

  // 3. אתגר: סוג תוכן אחד (הנפוץ ביותר) מתוך מה שחזר ומה שחדש, ואם חסר, פריטים מוכרים
  const eligible = (it) => CHALLENGE_KINDS.has(it.kind);
  let pool = [...new Set([...review, ...fresh])].filter(eligible);
  if (pool.length < sizes.challenge) {
    const known = items.filter((it) => progress.has(it.key) && eligible(it) && !pool.includes(it));
    pool = pool.concat(shuffled(known, rng).slice(0, sizes.challenge - pool.length));
  }
  const counts = {};
  for (const it of pool) counts[it.kind] = (counts[it.kind] || 0) + 1;
  const mainKind = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  let challenge = shuffled(pool.filter((it) => it.kind === mainKind), rng).slice(0, sizes.challenge);
  if (challenge.length < sizes.challenge && mainKind) { // משלימים מפריטים מוכרים מאותו סוג, כדי שהאתגר לא יסתובב על אותן מילים
    const have = new Set(challenge);
    challenge = challenge.concat(shuffled(items.filter((it) => it.kind === mainKind && isKnown(it) && !have.has(it)), rng).slice(0, sizes.challenge - challenge.length));
  }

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
      const activity = pickActivity(activities, { kind, level, exclude: used, rng, items: group_, prefer: role === 'challenge' ? (a) => a.game : undefined });
      if (!activity) continue;
      used.add(activity.id);
      steps.push({ type: 'play', role, activity: activity.id, kind, items: group_ });
    }
  };
  const learn = fresh.filter((it) => LEARN_KINDS.has(it.kind));
  if (learn.length) steps.push({ type: 'learn', items: learn });
  if (review.length) addPlay('review', review);
  if (fresh.length) addPlay('new', fresh);
  // משחק מתחלף: אחד ממשחקי ההרחבה, זה ששיחקו בו הכי פחות לאחרונה (recent = משחקים אחרונים, החדש ראשון)
  const spot = pickSpotlight({ skills, progress, items, activities, rng, exclude: used, recent });
  if (spot) { used.add(spot.activity.id); steps.push({ type: 'play', role: 'spotlight', activity: spot.activity.id, kind: spot.items[0].kind, items: spot.items }); }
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
    // מערבבים לפני המיון, כדי שבין שאלות באותה רמה הבחירה תהיה אקראית ולא תמיד אותה שאלה
    return shuffled(bank.filter((q) => q.skill === skill && !x.asked.has(q.id)), rng)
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

// ---------- משחק בחירה בסוף התרגול ----------
// משחקי הרחבה שמתחלפים ביניהם, כדי שכל אחד יופיע בתורו ולא רק בהגרלה
export const SPOTLIGHT_ACTIVITIES = ['opposites', 'number-match', 'color-lab', 'tap-name', 'degree-forms', 'verb-forms'];

/** בוחר את משחק ההרחבה שלא שיחקו בו הכי הרבה זמן (או בכלל לא). מחזיר { activity, items } או null. */
export function pickSpotlight({ skills, progress, items, activities, rng = Math.random, exclude = new Set(), recent = [] }) {
  const options = buildBonusOptions({
    skills, progress, items, rng, exclude,
    activities: activities.filter((a) => SPOTLIGHT_ACTIVITIES.includes(a.id)),
  });
  if (!options.length) return null;
  const age = (o) => { const i = recent.indexOf(o.activity.id); return i < 0 ? Infinity : i; };
  const best = options.reduce((m, o) => (age(o) > age(m) ? o : m)); // הרשימה מעורבת, אז בשוויון הבחירה אקראית
  return { activity: best.activity, items: best.items.slice(0, best.activity.id === 'tap-name' ? 1 : 5) };
}

/**
 * אפשרויות למשחק בונוס: לכל פעילות שמתאימה לרמת הלומד, כמה פריטים (מועדפים: כאלה שכבר פגש).
 * מחזיר [{ activity, items }] בסדר אקראי. exclude: פעילויות שכבר שוחקו בסשן.
 */
export function buildBonusOptions({ skills, progress, items, activities, rng = Math.random, exclude = new Set() }) {
  const levelOf = (skill) => skills[skill] ?? 1;
  const out = [];
  for (const a of activities) {
    if (exclude.has(a.id)) continue;
    const want = a.bonus ?? 5;
    const pool = items.filter((it) => a.kinds.includes(it.kind)
      && levelOf(it.skill) >= a.minLevel && levelOf(it.skill) < a.maxLevel
      && it.level <= Math.max(1, Math.ceil(levelOf(it.skill)))
      && (!a.needs || a.needs(it)));
    const min = Math.min(want, a.minItems ?? 3);
    if (pool.length < min) continue;
    const seen = shuffled(pool.filter((it) => progress.has(it.key)), rng);
    const unseen = pool.filter((it) => !progress.has(it.key)).sort((x, y) => y.level - x.level);
    // משחק שבוחר פריט אחד (תמונה אינטראקטיבית, שיחה): קודם מה שעוד לא שיחקו, בסדר אקראי, ותמונות אמיתיות לפני איורים.
    // אחרת אותו פריט היה חוזר כל פעם, כי רק הוא כבר "נראה".
    const single = want <= 1;
    const photoFirst = (list) => [...list.filter((it) => it.photo), ...list.filter((it) => !it.photo)];
    const picked = (single ? [...photoFirst(shuffled(unseen, rng)), ...photoFirst(seen)] : [...seen, ...unseen]).slice(0, want);
    if (picked.length >= min) out.push({ activity: a, items: picked });
  }
  return shuffled(out, rng);
}
