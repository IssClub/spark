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

// קולות "חידוש" (מצחיקים, לא מתאימים ללימוד) שלא נבחר אוטומטית
const NOVELTY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Deranged|Fred|Good News|Hysterical|Jester|Junior|Kathy|Organ|Princess|Ralph|Superstar|Trinoids|Whisper|Wobble|Zarvox|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/i;
const NICE = /\b(Ava|Samantha|Nicky|Allison|Susan|Zoe|Evan|Tessa|Karen|Daniel|Serena|Moira|Aaron|Joelle|Noelle)\b/i;

/** דירוג איכות קול: גבוה יותר = נעים וטבעי יותר. אפשר לבדוק בנפרד (קולות אנגלית בלבד). */
export function rankVoice(v) {
  const n = `${v.name || ''} ${v.voiceURI || ''}`;
  if (NOVELTY.test(v.name || '')) return -100;
  let r = 0;
  if (/premium/i.test(n)) r += 50;
  else if (/enhanced/i.test(n)) r += 40;
  else if (/siri|natural|neural|online/i.test(n)) r += 35;
  if (NICE.test(v.name || '')) r += 10;
  if (/^en[-_]US/i.test(v.lang || '')) r += 6; else if (/^en[-_](GB|AU|IE|ZA)/i.test(v.lang || '')) r += 3;
  if (v.localService) r += 1; // קולות במכשיר זמינים גם בלי אינטרנט
  return r;
}

/** הקול הכי טוב שמותקן באנגלית, או null אם אין קולות באנגלית. */
export function bestVoice(voices = window.speechSynthesis?.getVoices?.() || []) {
  const en = voices.filter((x) => /^en([-_]|$)/i.test(x.lang));
  if (!en.length) return null;
  return [...en].sort((a, b) => rankVoice(b) - rankVoice(a))[0];
}

/** הקול שנבחר ידנית, ואם לא נבחר: הקול הכי טוב שמותקן (עדיף על ברירת המחדל הדחוסה של המכשיר). */
export function selectedVoice() {
  if (!window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  const uri = getSavedVoiceUri();
  if (uri) { const v = voices.find((x) => x.voiceURI === uri); if (v) return v; }
  return bestVoice(voices);
}

/** האם הקול נחשב איכותי (Premium / Enhanced / Siri / טבעי). */
export const isHighQuality = (v) => /premium|enhanced|siri|natural|neural|online/i.test(`${v.name || ''} ${v.voiceURI || ''}`);
