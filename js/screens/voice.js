// מסך בחירת קול הקראה: רשימת קולות באנגלית במכשיר, עם האזנה לדוגמה.
import { el, icons, speak } from '../ui.js';
import { listVoices, getSavedVoiceUri, saveVoiceUri, bestVoice, isHighQuality, rankVoice } from '../voice.js';
import { playInSilent, setPlayInSilent, audioSessionSupported } from '../audio-session.js';

const SAMPLE = 'Hello! My name is Spark. Let us learn English together.';

export function voiceScreen({ go }, params = {}) {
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
    const auto = bestVoice(voices);
    list.append(row('', 'אוטומטי (מומלץ)', auto ? `הקול הכי טוב שמותקן: ${nameOf(auto)}` : 'הקול שהמכשיר בוחר לבד'));
    // קודם הקולות האיכותיים
    for (const v of [...voices].sort((a, b) => rankVoice(b) - rankVoice(a) || a.name.localeCompare(b.name))) {
      list.append(row(v.voiceURI, nameOf(v), `${isHighQuality(v) ? 'איכות גבוהה · ' : ''}${v.localService ? 'במכשיר' : 'דרך האינטרנט'}`));
    }
    if (!voices.length) list.append(el('p', { class: 'muted' }, 'לא נמצאו קולות באנגלית במכשיר הזה. אפשר להתקין קול אנגלי בהגדרות המכשיר (נגישות ← הקראה).'));
  };
  listVoices().then(draw);

  return el('div', { class: 'screen' },
    el('button', { class: 'icon-btn', 'aria-label': 'חזרה', onclick: () => go(params.back || 'home'), html: icons.back() }),
    el('h1', { class: 'h1' }, 'בחירת קול'),
    silentRow(),
    el('p', { class: 'muted' }, 'לחץ על קול כדי לשמוע אותו ולבחור בו. הבחירה נשמרת במכשיר הזה. הקולות הזמינים תלויים במכשיר.'),
    el('div', { class: 'card', style: { background: '#FFF2CC', color: '#8A5300', fontSize: '15px', padding: '12px 14px', lineHeight: 1.5 } },
      el('b', {}, 'רוצים קול נעים וטבעי יותר? '),
      'באייפון: הגדרות ← נגישות ← תוכן מדובר ← קולות ← English, ולהוריד קול מסוג Premium או Enhanced (למשל Ava או Samantha). אחרי ההורדה, לפתוח שוב את המסך הזה ולבחור בו.'),
    list);
}

/** מתג: קול גם כשהטלפון במצב שקט (עובד רק במכשירים שתומכים ב-Audio Session). */
function silentRow() {
  const supported = audioSessionSupported();
  const label = el('span', { style: { flex: 1, textAlign: 'right' } },
    el('b', {}, 'קול גם במצב שקט'),
    el('div', { class: 'muted small' }, supported ? 'ההקראה והצלילים יישמעו גם כשמתג השקט של הטלפון דלוק.' : 'המכשיר הזה לא תומך בזה. כדי לשמוע צריך להוציא את הטלפון ממצב שקט.'));
  const state = el('span', { class: 'voice-check' }, '');
  const btn = el('button', { class: 'voice-row', type: 'button', disabled: !supported }, state, label);
  const draw = () => { const on = supported && playInSilent(); btn.classList.toggle('on', on); state.textContent = on ? '✓' : ''; };
  btn.addEventListener('click', () => { setPlayInSilent(!playInSilent()); draw(); speak('Sound is on.', { rate: 0.85 }); });
  draw();
  return btn;
}
