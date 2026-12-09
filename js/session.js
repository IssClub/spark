// session.js — מריץ סשן שלם: הרכבה, כרטיסי לימוד, פעילויות, דירוג, סיכום ושמירה.
import { loadContent } from './content.js';
import { loadProgress, loadSkills, loadRecentActivities, saveSession, listTasks, loadTaskContext, setTaskStatus, awardXp } from './data.js';
import { parseTask, evaluateTask, TASK_XP } from './tasks.js';
import { overallLevel } from './auth.js';
import { buildPlan, buildBonusOptions, adjustLevel, confidenceAfter, ratingMessage, xpFor, nextStreak, localDate } from './engine.js';
import { srs } from './srs.js';
import { ACTIVITIES } from './activities/catalog.js';
import { createPlayContext } from './playctx.js';
import { itemLabel } from './constants.js';
import { showLearn } from './learn.js';
import { rateScreen, summaryScreen, levelNote, bonusScreen } from './session-ui.js';

const byId = Object.fromEntries(ACTIVITIES.map((a) => [a.id, a]));

/**
 * host: אלמנט שבו מציירים. setProgress(0..1): פס ההתקדמות. isAborted(): האם יצאו באמצע.
 * מחזיר { empty:true } אם אין מה לתרגל, אחרת מסיים אחרי מסך הסיכום.
 */
export async function runSession({ host, profile, setProgress, isAborted }) {
  const startedAt = new Date();
  const [content, progress, skillRows] = await Promise.all([loadContent(), loadProgress(profile.id), loadSkills(profile.id)]);
  const skills = Object.fromEntries(Object.entries(skillRows).map(([k, v]) => [k, v.level]));
  // מילים ממשימות הורה פתוחות מקבלות עדיפות בסשן. כשל בטעינת משימות לא עוצר את התרגול.
  const openTasks = await listTasks(profile.id).catch(() => []);
  const boost = openTasks.flatMap((t) => { const p = parseTask(t); return p.type === 'words' ? p.keys : []; });
  const recent = await loadRecentActivities(profile.id);
  // מצב ניסיון לתמונות אמיתיות: פותחים את האפליקציה עם ?photos=1 והשיעור כולל מילים שיש להן צילום
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('photos')) {
    const withPhoto = content.items.filter((it) => it.kind === 'word' && /\.jpg$/.test(it.img || ''));
    boost.push(...withPhoto.sort(() => Math.random() - 0.5).slice(0, 4).map((it) => it.key));
  }
  const plan = buildPlan({ skills, progress, items: content.items, activities: ACTIVITIES, now: startedAt, boost, recent });
  if (plan.empty) return { empty: true };

  // משקל כל צעד בפס ההתקדמות
  const weight = (s) => {
    if (s.type === 'learn') return s.items.length * 0.6;
    if (s.kind === 'passage') return s.items.reduce((n, p) => n + p.questions.length, 0);
    if (s.kind === 'grammar') return s.items.length * 4;
    return Math.min(8, Math.max(4, s.items.length));
  };
  const total = plan.steps.reduce((sum, s) => sum + weight(s), 0);
  let before = 0;

  const rate = overallLevel(profile.id) < 2 ? 0.75 : 0.85;
  const ctx = createPlayContext({ content, skills, rate, isAborted });

  const stepResults = [];
  for (const step of plan.steps) {
    if (isAborted()) return { aborted: true };
    const w = weight(step);
    ctx.setProgress = (f) => setProgress((before + f * w) / total);
    try {
      if (step.type === 'learn') {
        await showLearn({ host, items: step.items, ctx });
      } else {
        const act = byId[step.activity];
        const mod = await import(`./activities/${act.module.replace('./', '')}`);
        const r = await mod.play({ host, ctx, items: step.items });
        stepResults.push({ step, activity: act.id, skill: step.items[0].skill, level: skills[step.items[0].skill] ?? 1, ...r });
      }
    } catch (e) {
      console.error('session step failed', step, e); // שלב שנכשל לא מפיל את הסשן כולו
    }
    before += w;
    setProgress(before / total);
  }
  if (isAborted()) return { aborted: true };

  // ---- בסוף התרגול: הילד בוחר משחקים נוספים, כמה שהוא רוצה, עד שהוא מסיים או שנגמרו המשחקים ----
  setProgress(1);
  for (let round = 0; round < 12; round++) {
    const options = buildBonusOptions({
      skills, progress, items: content.items, activities: ACTIVITIES,
      exclude: new Set(stepResults.map((r) => r.activity)),
    });
    // התמונה האינטראקטיבית תמיד מוצעת כשהיא זמינה, ושאר המקומות (עד 8) מתחלפים בכל פעם
    const scenePick = options.find((o) => o.activity.id === 'tap-name');
    if (scenePick) options.splice(options.indexOf(scenePick), 1);
    options.splice(scenePick ? 7 : 8);
    if (scenePick) options.unshift(scenePick);
    if (!options.length) break;
    const choice = await bonusScreen({ host, options, again: round > 0 });
    if (isAborted()) return { aborted: true };
    if (!choice) break;
    ctx.setProgress = () => {};
    try {
      const mod = await import(`./activities/${choice.activity.module.replace('./', '')}`);
      const r = await mod.play({ host, ctx, items: choice.items });
      stepResults.push({ step: { role: 'bonus', kind: choice.items[0].kind, items: choice.items }, activity: choice.activity.id, skill: choice.items[0].skill, level: skills[choice.items[0].skill] ?? 1, ...r });
    } catch (e) {
      console.error('bonus game failed', choice.activity.id, e);
      break;
    }
  }
  if (isAborted()) return { aborted: true };

  // ---- ביצועים לפי מיומנות (לפני הדירוג העצמי) ----
  const perSkill = {};
  for (const r of stepResults) {
    const a = (perSkill[r.skill] ||= { correct: 0, total: 0 });
    a.correct += r.correct; a.total += r.total;
  }
  const all = Object.values(perSkill).reduce((t, a) => ({ correct: t.correct + a.correct, total: t.total + a.total }), { correct: 0, total: 0 });
  const mainSkill = Object.entries(perSkill).sort((a, b) => b[1].total - a[1].total)[0]?.[0];
  const preview = mainSkill ? adjustLevel(skills[mainSkill] ?? 1, { ...perSkill[mainSkill], selfRating: null }) : { outcome: 'stay', conflict: false };

  const selfRating = await rateScreen({
    host,
    messageFor: (rating) => ratingMessage(rating, mainSkill ? adjustLevel(skills[mainSkill] ?? 1, { ...perSkill[mainSkill], selfRating: rating }) : preview),
  });

  // ---- בניית מה שנשמר ----
  const now = new Date();
  const perItem = new Map();
  for (const r of stepResults) for (const a of r.answers) {
    const e = perItem.get(a.key) || { right: 0, total: 0, ms: [] };
    e.right += a.correct ? 1 : 0; e.total += 1; e.ms.push(a.ms);
    perItem.set(a.key, e);
  }
  // פריט נחשב "נכון" אם לפחות שני שלישים מהתשובות עליו נכונות (קטע קריאה עם כמה שאלות, מילה שנשאלה פעמיים)
  for (const k of [...perItem.keys()]) if (content.byKey.get(k)?.kind === 'dialogue') perItem.delete(k); // שיחות לא נכנסות לחזרה מרווחת
  for (const e of perItem.values()) e.correct = e.right / e.total >= 2 / 3;
  const itemRows = [...perItem.entries()].map(([key, e]) => {
    const item = content.byKey.get(key);
    const ms = e.ms.reduce((s, x) => s + x, 0) / e.ms.length;
    const rating = srs.ratingFor({ correct: e.correct, ms, selfRating });
    return { item_id: key, skill: item.skill, ...srs.review(progress.get(key) || null, rating, now) };
  });

  const skillUpdates = [];
  const levelNotes = [];
  for (const [skill, a] of Object.entries(perSkill)) {
    const row = skillRows[skill] || { level: 1, confidence: 0.3 };
    const adj = adjustLevel(row.level, { ...a, selfRating });
    skillUpdates.push({ skill, level: adj.level, confidence: confidenceAfter(row.confidence, a.total) });
    if (Math.abs(adj.delta) >= 0.05) levelNotes.push(levelNote(skill, row.level, adj.level));
  }

  const xp = xpFor(all.correct);
  const streak = nextStreak(profile, localDate(now));
  const payload = {
    profileId: profile.id, startedAt: startedAt.toISOString(), xpEarned: xp,
    summary: { correct: all.correct, total: all.total, selfRating, steps: stepResults.map((r) => ({ activity: r.activity, role: r.step.role, total: r.total, correct: r.correct })) },
    results: stepResults.map((r) => ({
      activity_type: r.activity, skill: r.skill, level_at_time: Math.round(r.level * 100) / 100,
      items_total: r.total, items_correct: r.correct, avg_response_ms: r.avgMs, self_rating: selfRating,
      details: { role: r.step.role, answers: r.answers },
    })),
    itemRows, skills: skillUpdates,
    profile: { xp: profile.xp + xp, ...streak },
  };

  const wrongWords = [...perItem.entries()].filter(([, e]) => !e.correct).map(([k]) => content.byKey.get(k))
    .map(itemLabel);
  const dueSoon = itemRows.map((r) => content.byKey.get(r.item_id)).slice(0, 6).map(itemLabel);
  // אחרי השמירה: משימות (סשנים / מילים) שהסתיימו נסגרות אוטומטית עם בונוס XP
  const finishTasks = async () => {
    try {
      const open = await listTasks(profile.id);
      const ctxT = await loadTaskContext(profile.id, open);
      const done = open.filter((t) => parseTask(t).type !== 'free' && evaluateTask(t, ctxT).done);
      for (const t of done) await setTaskStatus(t.id, 'done');
      if (done.length) await awardXp(profile.id, TASK_XP * done.length);
      return done.map((t) => t.title);
    } catch (e) { return []; }
  };
  const saveAll = async () => { await saveSession(payload); return finishTasks(); };
  await summaryScreen({
    host,
    summary: {
      name: profile.display_name, xp, correct: all.correct, total: all.total, streak: streak.current_streak,
      reviewWords: wrongWords.length ? [...new Set(wrongWords)] : dueSoon, allCorrect: wrongWords.length === 0, levelNotes,
    },
    saving: saveAll(), onRetry: saveAll,
  });
  return { done: true };
}
