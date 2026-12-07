// voice.js — בחירת קול ההקראה (Web Speech API). הבחירה נשמרת במכשיר.
const KEY = 'spark.voice';

let cached = null;

/** קולות באנגלית הזמינים במכשיר. הרשימה נטענת באיחור בחלק מהדפדפנים, לכן מחכים עד שנייה וחצי. */
export function listVoices() {
  if (cached?.length) return Promise.resolve(cached);
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (!synth) return resolve([]);
    const read = () => {
      const v = synth.getVoices().filter((x) => /^en([-_]|$)/i.test(x.lang));
      if (v.length) { cached = v.sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name)); resolve(cached); return true; }
      return false;
    };
    if (read()) return;
    const done = () => { synth.removeEventListener?.('voiceschanged', onChange); resolve(cached || []); };
    const onChange = () => { if (read()) synth.removeEventListener?.('voiceschanged', onChange); };
    synth.addEventListener?.('voiceschanged', onChange);
    setTimeout(done, 1500);
  });
}

export const getSavedVoiceUri = () => { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } };
export function saveVoiceUri(uri) {
  try { if (uri) localStorage.setItem(KEY, uri); else localStorage.removeItem(KEY); } catch (e) { /* לא קריטי */ }
}

/** הקול שנבחר, או null אם לא נבחר/לא קיים יותר (אז הדפדפן בוחר ברירת מחדל לפי lang). */
export function selectedVoice() {
  const uri = getSavedVoiceUri();
  if (!uri || !window.speechSynthesis) return null;
  return window.speechSynthesis.getVoices().find((v) => v.voiceURI === uri) || null;
}
