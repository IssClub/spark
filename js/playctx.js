// playctx.js — ההקשר שכל הפעילויות מקבלות: תוכן, רמות, הקראה (עם השהיה אחרי פידבק), ומצב קומבו.
import { speak } from './ui.js';

let pendingSpeech = null;

/**
 * skills: { skill: רמה }. rate: קצב ההקראה הרגיל (0.75 למתחילים). isAborted: האם יצאו מהמסך.
 * slow: משפטים וקטעים מוקראים לאט יותר. delay: ההקראה מתחילה רק אחרי צליל הפידבק,
 * והקראה חדשה מבטלת הקראה ממתינה.
 */
export function createPlayContext({ content, skills, rate = 0.85, isAborted = () => false }) {
  return {
    content, words: content.byKind('word'), pics: content.byKind('word').filter((w) => w.img),
    skills, levelOf: (it) => skills[it.skill] ?? 1, rng: Math.random, state: { combo: 0 },
    speak: (text, opts = {}) => {
      if (isAborted()) return;
      clearTimeout(pendingSpeech);
      const go = () => { if (!isAborted()) speak(text, { rate: opts.slow ? (rate < 0.8 ? 0.55 : 0.65) : rate }); };
      if (opts.delay) pendingSpeech = setTimeout(go, opts.delay); else go();
    },
    setProgress: () => {},
  };
}
