// fx — נקודת כניסה אחת לשכבת החוויה. הפעילויות קוראות רק לכאן.
import * as sound from './sound.js';
import * as e from './effects.js';

export { createMascot } from './mascot.js';
export { isMuted, setMuted } from './sound.js';

export const fx = {
  /** נגיעה בכפתור. */
  tap() { sound.play('tap'); },
  /** תשובה נכונה על אלמנט. combo = כמה נכונות ברצף (כולל זו). */
  correct(target, { combo = 1 } = {}) {
    sound.play('correct');
    if (combo >= 3) setTimeout(() => sound.playCombo(combo), 180);
    e.burst(target, { count: combo >= 3 ? 20 : 14 });
    e.pop(target);
    e.vibrate(15);
    if (combo >= 3) e.banner(`${combo} ברצף!`);
  },
  /** כוכבים מתפרצים (תשובה נכונה בשיחה). */
  star(target) { e.starBurst(target); },
  /** טעות: רכה, בלי להעניש. */
  wrong(target) {
    sound.play('wrong');
    e.shake(target);
    e.vibrate([25, 40, 25]);
  },
  /** XP שצף מעל אלמנט. */
  xp(target, amount) { e.floatText(target, `+${amount} XP`); },
  /** חגיגת סוף סשן. */
  win() { sound.play('win'); e.confetti(); e.vibrate([40, 60, 40, 60, 80]); },
  /** עליית דרגה או רמה. */
  levelUp() { sound.play('levelup'); e.confetti({ count: 120 }); },
};
