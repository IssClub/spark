// דשבורד מנהל ראשי: שימוש בכל המשפחות (כניסות ופעילות), בלי תוכן ובלי תוצאות. דורש מיגרציה 002 ורישום ב-platform_admins.
import { el, icons, loadingScreen, friendlyError } from '../ui.js';
import { loadAdminOverview } from '../data.js';
import { ago, barHeights, dayLabel, familyStatus } from '../admin-logic.js';

const STATUS = { active: ['פעילה השבוע', 'var(--mint)'], idle: ['לא פעילה', 'var(--ink-2)'], none: ['טרם התאמנה', 'var(--flame)'] };
const tile = (cls, value, text) => el('div', { class: 'tile ' + cls }, el('b', {}, String(value ?? 0)), el('span', {}, text));

export function adminScreen({ go }) {
  const root = el('div', { class: 'screen', style: { gap: '14px' } }, loadingScreen('טוען את הדשבורד...'));
  const back = () => el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => go('parent'), html: icons.back() });
  load();
  return root;

  async function load() {
    try { draw(await loadAdminOverview()); } catch (e) {
      root.replaceChildren(back(), el('h2', { class: 'h2' }, 'לא הצלחנו לטעון'), el('p', { class: 'muted' }, /not platform admin/i.test(String(e?.message)) ? 'אין לך הרשאת מנהל ראשי.' : friendlyError(e)),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { root.replaceChildren(loadingScreen('טוען...')); load(); } }, 'נסה שוב'));
    }
  }

  function draw(d) {
    const heights = barHeights(d.daily.map((x) => x.active));
    const chart = el('div', { class: 'adm-chart', dir: 'ltr' }, d.daily.map((x, i) => el('div', { class: 'adm-col', title: `${dayLabel(x.day)}: ${x.active} פעילים, ${x.sessions} סשנים` },
      el('span', { class: 'adm-n' }, x.active ? String(x.active) : ''), el('i', { style: { height: `${heights[i]}%` } }), el('span', { class: 'adm-d' }, dayLabel(x.day)))));
    const rows = d.families.map((f) => {
      const [label, color] = STATUS[familyStatus(f)];
      return el('div', { class: 'card adm-fam' },
        el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px' } }, el('b', {}, f.name), el('span', { class: 'small', style: { color, fontWeight: 700 } }, label)),
        el('div', { class: 'small muted ltr', style: { textAlign: 'right' } }, f.admin_email || ''),
        el('div', { class: 'small muted' }, `${f.profiles} פרופילים · נרשמה ${ago(f.created_at)}`),
        el('div', { class: 'small muted' }, `כניסה אחרונה: ${ago(f.last_sign_in)} · תרגול אחרון: ${ago(f.last_practice)}`),
        el('div', { class: 'small muted' }, `השבוע: ${f.sessions_7d} סשנים · ${f.minutes_7d} דקות`));
    });
    root.replaceChildren(
      el('div', { class: 'top-row' }, back(), el('div', { style: { flex: 1 } }, el('h1', { class: 'h2' }, 'דשבורד מנהל'), el('div', { class: 'small muted' }, `עודכן ${ago(d.generated_at)}`))),
      el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' } },
        tile('lilac', d.totals.families, 'משפחות'), tile('mint', d.totals.learners, 'לומדים'), tile('flame', d.totals.parents, 'הורים')),
      el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' } },
        tile('lilac', d.active.d1, 'פעילים היום'), tile('mint', d.active.d7, 'פעילים 7 ימים'), tile('flame', d.active.d30, 'פעילים 30 יום')),
      el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, el('b', {}, 'פרופילים פעילים ביום (14 ימים)'), chart),
      el('b', {}, `משפחות (${d.families.length})`), ...rows,
      el('div', { class: 'small muted', style: { textAlign: 'center' } }, 'סיכומי שימוש בלבד: בלי הודעות ובלי תוצאות. אימייל מוסתר.'));
  }
}
