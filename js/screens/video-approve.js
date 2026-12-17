// אישור הורה לסרטון של קבוצת גיל גבוהה יותר. מגיעים אליו אחרי הזנת קוד הורה (parentGate), ומסביר מה מאשרים.
import { el, icons } from '../ui.js';
import { getActiveProfile } from '../auth.js';
import { loadVideos } from './videos.js';
import { loadResults, setApproval } from '../video-store.js';
import { ageOf, passed } from '../video-access.js';

export function videoApproveScreen({ go }, params = {}) {
  const child = getActiveProfile();
  const root = el('div', { class: 'screen', style: { gap: '14px' } }, el('p', { class: 'muted' }, 'רגע...'));
  loadVideos().then((videos) => {
    const v = videos.find((x) => x.yt === params.yt);
    if (!v) return go('videos');
    const results = loadResults(child.id);
    const done = videos.filter((x) => x.ageMin <= ageOf(child) && passed(results[x.yt])).length;
    const decide = (status) => { setApproval(child.id, v.yt, status); go('videos'); };
    root.replaceChildren(
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => go('videos'), html: icons.back() }),
      el('h1', { class: 'h2' }, `אישור הורה: ${v.title}`),
      el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
        el('b', {}, `${child.display_name} ביקש/ה לצפות בסרטון של קבוצת גיל גבוהה יותר`),
        el('p', { style: { margin: 0 } }, `${child.display_name} עבר/ה בהצלחה את כל הסרטונים המתאימים לגילו/ה (${done} סרטונים), ולכן הסרטון הבא מוצע לו/לה.`),
        el('div', { class: 'small muted' }, `הסרטון: ${v.title}${v.titleHe ? ` (${v.titleHe})` : ''} · ${v.channel || ''}`),
        el('div', { class: 'small muted' }, `מיועד לגילאי ${v.ageMin} ומעלה, רמה ${v.level}`)),
      el('div', { class: 'card', style: { background: '#FFF2CC', color: '#8A5300', display: 'flex', flexDirection: 'column', gap: '6px' } },
        el('b', {}, 'מה חשוב לדעת על התוכן'),
        el('p', { style: { margin: 0 } }, v.matureNote || `הנושא והאנגלית מתקדמים יותר מהסרטונים הקודמים, והוא מיועד לגילאי ${v.ageMin}+. אין בו תוכן רגיש במיוחד.`)),
      el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
        el('b', {}, 'מה כל בחירה עושה'),
        el('p', { style: { margin: 0 } }, 'אישור: הסרטון נפתח לצפייה וליצירת תרגול, והוא נשמר במכשיר הזה.'),
        el('p', { style: { margin: 0 } }, 'דחייה: הסרטון יוסתר מ' + child.display_name + ' ולא יוצע שוב.')),
      el('button', { class: 'btn btn-primary', type: 'button', onclick: () => decide('approved') }, `אשר ל${child.display_name} לצפות`),
      el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => decide('rejected') }, 'אל תאשר'));
  });
  return root;
}
