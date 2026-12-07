// מסך בחירת קול הקראה: רשימת קולות באנגלית במכשיר, עם האזנה לדוגמה.
import { el, icons, speak } from '../ui.js';
import { listVoices, getSavedVoiceUri, saveVoiceUri } from '../voice.js';

const SAMPLE = 'Hello! My name is Spark. Let us learn English together.';

export function voiceScreen({ go }) {
  const list = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    el('div', { class: 'muted' }, 'טוען קולות...'));
  const nameOf = (v) => `${v.name.replace(/^(Microsoft|Google)\s+/i, '')} (${v.lang})`;

  const draw = (voices) => {
    const saved = getSavedVoiceUri();
    list.replaceChildren();
    const row = (uri, title, sub) => {
      const on = (saved || '') === uri;
      const b = el('button', { class: 'voice-row' + (on ? ' on' : ''), type: 'button' },
        el('span', { class: 'voice-check' }, on ? '✓' : ''),
        el('span', { style: { flex: 1, textAlign: 'right' } }, el('b', { class: 'ltr' }, title), sub && el('div', { class: 'muted small' }, sub)),
        el('span', { class: 'icon-btn lilac', style: { width: '40px', height: '40px' }, html: icons.speaker(20) }));
      b.addEventListener('click', () => {
        saveVoiceUri(uri);
        speak(SAMPLE, { rate: 0.85 });
        draw(voices);
      });
      return b;
    };
    list.append(row('', 'ברירת מחדל של המכשיר', 'הקול שהמכשיר בוחר לבד'));
    for (const v of voices) list.append(row(v.voiceURI, nameOf(v), v.localService ? 'במכשיר' : 'דרך האינטרנט'));
    if (!voices.length) list.append(el('p', { class: 'muted' }, 'לא נמצאו קולות באנגלית במכשיר הזה. אפשר להתקין קול אנגלי בהגדרות המכשיר (נגישות ← הקראה).'));
  };
  listVoices().then(draw);

  return el('div', { class: 'screen' },
    el('button', { class: 'icon-btn', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() }),
    el('h1', { class: 'h1' }, 'בחירת קול'),
    el('p', { class: 'muted' }, 'לחץ על קול כדי לשמוע אותו ולבחור בו. הבחירה נשמרת במכשיר הזה. הקולות הזמינים תלויים במכשיר.'),
    list);
}
