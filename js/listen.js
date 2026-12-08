// listen.js — זיהוי דיבור באנגלית (Web Speech API). לא זמין בכל מכשיר, ולכן תמיד יש חלופה.

/** האם אפשר להקשיב. באייפון, אפליקציה שהוספה למסך הבית לא תומכת בזיהוי דיבור. */
export function listenSupport() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return { ok: false, reason: 'unsupported' };
  if (window.navigator.standalone === true) return { ok: false, reason: 'standalone' };
  return { ok: true, SR };
}

/**
 * מקשיב פעם אחת. מחזיר { ok: true, transcripts: [...] } או { ok: false, error }.
 * error: 'not-allowed' (אין הרשאת מיקרופון), 'no-speech' (לא נשמע כלום), 'unsupported', או שגיאה אחרת.
 */
export function listenOnce({ lang = 'en-US', timeoutMs = 9000 } = {}) {
  const sup = listenSupport();
  if (!sup.ok) return Promise.resolve({ ok: false, error: 'unsupported' });
  return new Promise((resolve) => {
    const rec = new sup.SR();
    rec.lang = lang; rec.interimResults = false; rec.maxAlternatives = 3; rec.continuous = false;
    let done = false;
    const finish = (r) => { if (done) return; done = true; clearTimeout(timer); try { rec.stop(); } catch (e) { /* כבר נעצר */ } resolve(r); };
    const timer = setTimeout(() => finish({ ok: false, error: 'no-speech' }), timeoutMs);
    rec.onresult = (ev) => {
      const alts = [];
      for (const res of ev.results) for (let i = 0; i < res.length; i++) alts.push(res[i].transcript);
      finish(alts.length ? { ok: true, transcripts: alts } : { ok: false, error: 'no-speech' });
    };
    rec.onerror = (ev) => finish({ ok: false, error: ev.error || 'error' });
    rec.onend = () => finish({ ok: false, error: 'no-speech' });
    try { rec.start(); } catch (e) { finish({ ok: false, error: 'error' }); }
  });
}
