// usage-reset.js — איפוס נתוני תרגול של פרופיל (לוגיקה טהורה, נבדקת ב-tests/usage-reset.test.mjs).
// הפרופיל עצמו נשאר (שם, שנת לידה, אווטאר, קוד), וגם צ'אט, משימות ואתגרים.

/** שדות הפרופיל שמתאפסים. */
export const RESET_PROFILE_FIELDS = Object.freeze({
  xp: 0, current_streak: 0, best_streak: 0, streak_freezes: 1, last_active_date: null, placement_done: false,
});

/** רמות מיומנות אחרי איפוס (כמו פרופיל חדש). */
export const RESET_SKILL = Object.freeze({ level: 1, confidence: 0.3 });

/** טבלאות שמוחקים מהן את כל השורות של הפרופיל (לפי profile_id). */
export const RESET_TABLES = Object.freeze(['item_progress', 'activity_results', 'sessions', 'profile_badges']);

/** מפתחות localStorage של הפרופיל במכשיר הזה. */
export const localKeysFor = (profileId) => [
  `spark.video.results.${profileId}`, `spark.video.approvals.${profileId}`, `spark.video.rounds.${profileId}`,
  `spark.chatSeen.${profileId}`, `spark.onb.child.${profileId}`,
];
