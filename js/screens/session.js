// מסך הסשן: כותרת עם יציאה ופס התקדמות, ואזור שבו הפעילויות מציירות.
import { el, icons, toast, friendlyError } from '../ui.js';
import { getActiveProfile, overallLevel } from '../auth.js';
import { runSession } from '../session.js';

export function sessionScreen({ go }) {
  const profile = getActiveProfile();
  let aborted = false;
  const fill = el('i', { style: { width: '0%' } });
  const host = el('div', { class: 'session-host' }, el('div', { class: 'stage', style: { alignItems: 'center', justifyContent: 'center' } }, el('div', { class: 'spinner' })));
  const setProgress = (f) => { fill.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; };

  const exit = () => {
    if (!window.confirm('לצאת מהתרגול? ההתקדמות של הסשן הזה לא תישמר.')) return;
    aborted = true;
    go('home');
  };

  const node = el('div', { style: { display: 'flex', flexDirection: 'column', flex: 1 } },
    el('div', { class: 'session-head' },
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'יציאה', onclick: exit, html: icons.close() }),
      el('div', { class: 'bar thick mint', style: { flex: 1 } }, fill)),
    host);
  if (profile && overallLevel(profile.id) === 1) node.dataset.beginner = '1'; // רקע ירוק למתחילים

  runSession({ host, profile, setProgress, isAborted: () => aborted })
    .then((r) => {
      if (aborted) return;
      if (r?.empty) {
        toast('אין מה לתרגל כרגע. כל הכבוד, חזור מחר!');
      }
      go('home');
    })
    .catch((e) => {
      if (aborted) return;
      console.error(e);
      toast(friendlyError(e), { error: true });
      go('home');
    });
  return node;
}
