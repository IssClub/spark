// audio-session.js — האם הקול יושמע גם כשהטלפון במצב שקט. באייפון, מצב שקט משתיק גם הקראה וצלילים בדפדפן.
// ה-Audio Session API (Safari באייפון, מגרסה חדשה) מאפשר לבקש "playback": קול שנשמע גם במצב שקט.
// במכשירים בלי ה-API הזה אי אפשר, ושם צריך להוציא מצב שקט.
const KEY = 'spark.playInSilent';

export const playInSilent = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } };
export function setPlayInSilent(on) { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* לא קריטי */ } applyAudioSession(); }
export const audioSessionSupported = () => !!globalThis.navigator?.audioSession;

/** מחיל את ההגדרה. 'playback' = נשמע גם בשקט, 'auto' = ברירת המחדל של המכשיר. */
export function applyAudioSession() {
  try {
    if (audioSessionSupported()) navigator.audioSession.type = playInSilent() ? 'playback' : 'auto';
  } catch (e) { /* אין תמיכה: ממשיכים בשקט */ }
}
