// מצב אורח: שואלים רק בן כמה, כדי להתאים את מבחן המיקום. שום דבר לא נשמר.
import { el, icons } from '../ui.js';
import { startGuest } from '../guest.js';

export function guestStartScreen({ go }) {
  const ages = [7, 8, 9, 10, 11, 12, 13, 14];
  const pick = (age) => { startGuest(age); go('home'); };
  return el('div', { class: 'screen' },
    el('button', { class: 'icon-btn', 'aria-label': 'חזרה', onclick: () => go('login'), html: icons.back() }),
    el('h1', { class: 'h1' }, 'בן/בת כמה אתם?'),
    el('p', { class: 'muted' }, 'זה רק כדי להתחיל ברמה מתאימה. מצב אורח לא שומר כלום, ואפשר לנסות את המבחן והתרגול בלי להירשם.'),
    el('div', { class: 'tile-row', style: { gap: '12px', direction: 'rtl' } },
      ages.map((a) => el('button', { class: 'btn btn-outline', type: 'button', style: { minWidth: '72px' }, onclick: () => pick(a) }, String(a))),
      el('button', { class: 'btn btn-outline', type: 'button', style: { minWidth: '72px' }, onclick: () => pick(16) }, '15+')));
}
