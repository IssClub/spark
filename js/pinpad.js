// pinpad.js — מקלדת קוד בן 4 ספרות (נקודות, מקשים, תמיכה במקלדת פיזית). משותפת למסך הכניסה ולשער ההורים.
import { el, friendlyError } from './ui.js';

/**
 * onComplete(pin) מחזירה Promise: true = הצליח (המסך כבר מנווט הלאה), false = קוד שגוי.
 * מחזיר { dotsRow, status, keypad, attach(screenNode) } — attach מפעיל את המקלדת הפיזית כל עוד המסך בדף.
 */
export function createPinPad({ onComplete }) {
  let pin = '';
  let busy = false;
  const dots = [0, 1, 2, 3].map(() => el('div', { class: 'pin-dot' }));
  const dotsRow = el('div', { class: 'pin-dots', 'aria-label': 'הקוד שהוקלד' }, dots);
  const status = el('p', { class: 'form-error', role: 'alert', style: { textAlign: 'center' } });
  const keyNodes = [];
  const paint = () => dots.forEach((d, i) => d.classList.toggle('on', pin.length > i));
  const lock = (on) => keyNodes.forEach((k) => { k.disabled = on; });

  async function press(k) {
    if (busy) return;
    status.textContent = '';
    if (k === 'del') { pin = pin.slice(0, -1); paint(); return; }
    if (pin.length >= 4) return;
    pin += k;
    paint();
    if (pin.length < 4) return;
    busy = true;
    lock(true);
    try {
      if (await onComplete(pin)) return;
      status.textContent = 'קוד שגוי, נסה שוב';
      dotsRow.classList.remove('shake');
      void dotsRow.offsetWidth; // מאתחל את האנימציה
      dotsRow.classList.add('shake');
    } catch (e) {
      status.textContent = friendlyError(e);
    }
    pin = '';
    paint();
    busy = false;
    lock(false);
  }

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) => {
    if (k === '') return el('div');
    const node = el('button', { class: 'key' + (k === 'del' ? ' small' : ''), type: 'button', onclick: () => press(k) }, k === 'del' ? 'מחק' : k);
    keyNodes.push(node);
    return node;
  });

  return {
    dotsRow, status, keypad: el('div', { class: 'keypad' }, keys),
    attach(screenNode) {
      const onKey = (e) => {
        if (!screenNode.isConnected) { document.removeEventListener('keydown', onKey); return; }
        if (/^[0-9]$/.test(e.key)) press(e.key);
        else if (e.key === 'Backspace') press('del');
      };
      document.addEventListener('keydown', onKey);
    },
  };
}
