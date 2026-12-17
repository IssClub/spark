// שער למסך הורה: דורש את הקוד של אחד מפרופילי ההורים, כדי שילדים לא יכנסו.
import { el, icons } from '../ui.js';
import { rpc } from '../supabase.js';
import { session } from '../auth.js';
import { createPinPad } from '../pinpad.js';

/** params: { next, nextParams, back } אחרי קוד נכון הולכים ל-next (ברירת מחדל: מסך הורה), וחזרה ל-back (ברירת מחדל: בית). */
export function parentGateScreen({ go }, params = {}) {
  const parents = session.profiles.filter((p) => p.kind === 'parent');
  const pad = createPinPad({
    onComplete: async (pin) => {
      for (const p of parents) {
        if ((await rpc('verify_profile_pin', { p_profile_id: p.id, p_pin: pin })) === true) { go(params.next || 'parent', params.nextParams); return true; }
      }
      return false;
    },
  });
  const screen = el('div', { class: 'screen', style: { alignItems: 'center', gap: '20px' } },
    el('button', { class: 'icon-btn', style: { alignSelf: 'flex-start' }, 'aria-label': 'חזרה', onclick: () => go(params.back || 'home'), html: icons.back() }),
    el('h2', { class: 'h2', style: { textAlign: 'center' } }, params.next ? 'אישור הורה' : 'מסך הורה'),
    el('p', { class: 'muted', style: { textAlign: 'center' } }, parents.length ? 'הכנס את הקוד של הורה' : 'אין פרופיל הורה במשפחה'),
    pad.dotsRow, pad.status, pad.keypad);
  pad.attach(screen);
  return screen;
}
