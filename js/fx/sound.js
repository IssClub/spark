// sound.js — צלילי משחק שנוצרים בקוד (Web Audio). בלי קבצים ובלי עלות.
// הדפדפן מתיר שמע רק אחרי נגיעה של המשתמש, ולכן ההקשר נוצר בהשמעה הראשונה.
const KEY = 'spark.muted';
let ctx = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch (e) { /* ממשיכים בלי שמירה */ }

export const isMuted = () => muted;
export function setMuted(value) {
  muted = !!value;
  try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch (e) { /* לא קריטי */ }
}

function getCtx() {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch (e) {
    return null;
  }
}

/** צליל בודד עם פתיחה וסגירה רכות (בלי "קליק"). */
function tone(c, { freq, t = 0, dur = 0.15, type = 'sine', gain = 0.2, slideTo }) {
  const osc = c.createOscillator();
  const amp = c.createGain();
  const now = c.currentTime + t;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(gain, now + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(amp).connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.03);
}

// תווים (הרץ): סולם פנטטוני שתמיד נשמע טוב ביחד
const N = { c5: 523, d5: 587, e5: 659, g5: 784, a5: 880, c6: 1047, e6: 1319, g6: 1568 };

const SOUNDS = {
  tap: [{ freq: 520, dur: 0.05, type: 'triangle', gain: 0.1 }],
  correct: [{ freq: N.e5, dur: 0.12 }, { freq: N.a5, t: 0.09, dur: 0.22 }],
  // טעות: צליל נמוך ורך, לא מעניש
  wrong: [{ freq: 330, slideTo: 220, dur: 0.28, type: 'triangle', gain: 0.14 }],
  win: [
    { freq: N.c5, dur: 0.16 }, { freq: N.e5, t: 0.12, dur: 0.16 }, { freq: N.g5, t: 0.24, dur: 0.16 },
    { freq: N.c6, t: 0.36, dur: 0.5, gain: 0.22 }, { freq: N.e6, t: 0.36, dur: 0.5, gain: 0.1 },
  ],
  levelup: [
    { freq: N.g5, dur: 0.12 }, { freq: N.c6, t: 0.1, dur: 0.12 }, { freq: N.e6, t: 0.2, dur: 0.12 }, { freq: N.g6, t: 0.3, dur: 0.4 },
  ],
};

export function play(name) {
  const c = getCtx();
  const notes = SOUNDS[name];
  if (!c || !notes) return;
  for (const n of notes) tone(c, n);
}

/** צליל קומבו: עולה בצליל עם כל תשובה נכונה ברצף. */
export function playCombo(streak) {
  const c = getCtx();
  if (!c) return;
  const scale = [N.c5, N.d5, N.e5, N.g5, N.a5, N.c6, N.e6, N.g6];
  const i = Math.min(streak, scale.length - 1);
  tone(c, { freq: scale[i], dur: 0.14 });
  tone(c, { freq: scale[i] * 2, t: 0.07, dur: 0.18, gain: 0.1 });
}
