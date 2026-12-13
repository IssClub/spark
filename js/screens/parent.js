// מסך הורה: דוח שבועי לכל לומד (ימי תרגול, דקות, מילים חדשות, מיומנויות, תובנה, מילים קשות).
import { el, icons, loadingScreen, friendlyError, toast } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { session, isAdmin } from '../auth.js';
import { loadReportData, listTasks, loadTaskContext, setTaskStatus, loadFamilyGoal, saveFamilyGoal } from '../data.js';
import { weekKey, defaultTarget, GOAL_STEP } from '../goal.js';
import { evaluateTask, dueLabel } from '../tasks.js';
import { loadContent } from '../content.js';
import { itemLabel } from '../constants.js';
import { buildReport, weekRange } from '../report.js';

const TONE = { good: 'var(--mint)', weak: 'var(--pink)', mid: 'var(--primary)' };

export function parentScreen({ go }) {
  let goalTarget = null; // היעד השבועי הנוכחי (null = ברירת מחדל)
  const root = el('div', { class: 'screen', style: { gap: '14px' } }, loadingScreen('טוען את הדוח...'));
  load();
  return root;

  async function load() {
    try {
      const { start } = weekRange();
      const [data, content, goalRow] = await Promise.all([loadReportData(start), loadContent(), loadFamilyGoal(weekKey()).catch(() => null)]);
      goalTarget = goalRow?.target ?? null;
      const labelOf = (id) => { const it = content.byKey.get(id); return it ? itemLabel(it) : null; };
      const taskLists = await Promise.all(session.profiles.map(async (p) => {
        const all = await listTasks(p.id, ['open', 'done']).catch(() => []);
        const open = all.filter((t) => t.status === 'open');
        const tctx = await loadTaskContext(p.id, open).catch(() => ({ sessions: [], practiced: [] }));
        return [p.id, all.slice(-6).reverse().map((t) => ({ task: t, progress: t.status === 'open' ? evaluateTask(t, tctx) : null }))];
      }));
      const tasksOf = Object.fromEntries(taskLists);
      const reports = session.profiles.map((p) => {
        const skills = Object.fromEntries(data.skills.filter((r) => r.profile_id === p.id).map((r) => [r.skill, Number(r.level)]));
        return { profile: p, tasks: tasksOf[p.id] || [], report: buildReport({
          profile: p, skills, labelOf,
          sessions: data.sessions.filter((r) => r.profile_id === p.id),
          results: data.results.filter((r) => r.profile_id === p.id),
          progress: data.progress.filter((r) => r.profile_id === p.id),
        }) };
      });
      // לומדים קודם, הורים אחרונים. ברירת המחדל: הלומד הראשון שהתאמן השבוע
      reports.sort((a, b) => (a.profile.kind === 'parent') - (b.profile.kind === 'parent'));
      const first = reports.find((x) => x.profile.kind !== 'parent' && x.report.days > 0) || reports[0];
      draw(reports, first?.profile.id ?? 'all');
    } catch (e) {
      root.replaceChildren(
        el('h2', { class: 'h2' }, 'לא הצלחנו לטעון את הדוח'), el('p', { class: 'muted' }, friendlyError(e)),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => { root.replaceChildren(loadingScreen('טוען...')); load(); } }, 'נסה שוב'),
        el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => go('home') }, 'חזרה'));
    }
  }

  /** קביעת יעד שבועי משפחתי (להורה מחובר בלבד): כפתורי + ו- בקפיצות של 50, ושמירה. */
  function goalCard() {
    const learners = session.profiles.filter((p) => p.kind !== 'parent').length;
    let value = goalTarget ?? defaultTarget(learners);
    const num = el('b', { class: 'ltr', style: { fontSize: '22px', minWidth: '56px', textAlign: 'center' } }, String(value));
    const step = (d) => { value = Math.max(GOAL_STEP, value + d); num.textContent = String(value); };
    const save = el('button', { class: 'btn btn-primary', type: 'button', style: { width: 'auto', padding: '8px 18px' }, onclick: async () => {
      save.disabled = true;
      try { await saveFamilyGoal(weekKey(), value); goalTarget = value; toast('היעד השבועי נשמר'); } catch (e) { toast(friendlyError(e), { error: true }); }
      save.disabled = false;
    } }, 'שמירה');
    return el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
      el('b', {}, 'מטרה משפחתית לשבוע'),
      el('div', { class: 'small muted' }, 'כמה תשובות נכונות כל המשפחה צריכה לצבור ביחד (ראשון עד שבת)'),
      el('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
        el('button', { class: 'chip-btn', type: 'button', onclick: () => step(-GOAL_STEP) }, '−'), num,
        el('button', { class: 'chip-btn', type: 'button', onclick: () => step(GOAL_STEP) }, '+'), save),
      goalTarget == null && el('div', { class: 'small muted' }, `לא נקבע יעד: משתמשים בברירת מחדל (${defaultTarget(learners)})`));
  }

  function draw(reports, active) {
    const label = reports[0]?.report.range.label ?? weekRange().label;
    const tab = (id, text) => el('button', { class: 'ptab' + (active === id ? ' on' : ''), type: 'button', onclick: () => draw(reports, id) }, text);
    const tabs = el('div', { class: 'ptabs' }, ...reports.map((r) => tab(r.profile.id, r.profile.display_name)), reports.length > 1 && tab('all', 'כולם'));

    const body = active === 'all' ? allView(reports, (id) => draw(reports, id)) : childView(reports.find((r) => r.profile.id === active), go, () => { root.replaceChildren(loadingScreen('מעדכן...')); load(); });
    root.replaceChildren(
      el('div', { class: 'top-row' },
        el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() }),
        el('div', { style: { flex: 1 } }, el('h1', { class: 'h2' }, 'מסך הורה'), el('div', { class: 'small muted' }, `השבוע: ${label}`))),
      tabs, goalCard(), body,
      isAdmin() && el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => go('addProfile') }, 'הוספת לומד'));
  }
}

const tile = (cls, value, text) => el('div', { class: 'tile ' + cls }, el('b', {}, value), el('span', {}, text));

function childView({ profile, report: r, tasks }, go, reload) {
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } },
    el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' } },
      tile('lilac', `${r.days}/7`, 'ימי תרגול'), tile('mint', String(r.minutes), 'דקות'), tile('flame', String(r.newWords), 'מילים חדשות')),
    el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      el('div', { style: { display: 'flex', justifyContent: 'space-between' } }, el('b', {}, 'מיומנויות'), el('span', { class: 'small muted' }, 'סולם 1–6')),
      ...r.skills.map((k) => el('div', { class: 'skill-row' },
        el('span', {}, k.name),
        el('div', { class: 'bar' }, el('i', { style: { width: `${k.pct}%`, background: TONE[k.tone] } })),
        el('span', { class: 'ltr', style: { fontWeight: 700 } }, k.level.toFixed(1))))),
    el('div', { class: 'note' }, el('span', { html: icons.spark(26, r.insight.tone === 'good' ? '#0F8A6F' : '#6C3BF5'), style: { flex: 'none' } }), el('div', {}, r.insight.text)),
    el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
      el('b', {}, 'מילים שקשות'),
      r.hardWords.length
        ? el('div', { class: 'chips-row' }, r.hardWords.map((w) => el('span', { class: 'chip-word' }, w)))
        : el('span', { class: 'small muted' }, 'עדיין אין מילים שחוזרות כקשות. כל הכבוד!')),
    el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, el('b', {}, 'משימות'),
        el('button', { class: 'btn-outline', type: 'button', onclick: () => go('taskNew', { profileId: profile.id }) }, 'שלח משימה')),
      tasks.length ? el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, tasks.map(({ task: t, progress: pr }) =>
        el('div', { class: 'task-row' },
          el('div', { style: { flex: 1 } }, el('div', { style: { fontWeight: 600 } }, t.title),
            el('div', { class: 'small muted' }, t.status === 'done' ? 'הושלמה' : `${pr && pr.total > 1 ? `${pr.current}/${pr.total} · ` : ''}${t.due_date ? `עד ${dueLabel(t.due_date)}` : 'פתוחה'}`)),
          t.status === 'open' ? el('button', { class: 'link-btn', type: 'button', onclick: async () => { await setTaskStatus(t.id, 'cancelled'); reload(); } }, 'ביטול') : el('span', { style: { color: 'var(--mint)', fontWeight: 700 } }, '✓'))))
        : el('span', { class: 'small muted' }, 'עדיין לא נשלחו משימות.')),
    el('div', { class: 'small muted', style: { textAlign: 'center' } },
      `${profile.display_name}: רצף ${profile.current_streak} ימים · ${profile.xp} XP${r.accuracy !== null ? ` · הצלחה ${Math.round(r.accuracy * 100)}% השבוע` : ''}`));
}

function allView(reports, open) {
  return el('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
    reports.map(({ profile, report: r }) => el('button', { class: 'card all-row', type: 'button', onclick: () => open(profile.id) },
      avatarNode(profile, 48),
      el('div', { style: { flex: 1, textAlign: 'right' } }, el('b', {}, profile.display_name),
        el('div', { class: 'small muted' }, `${r.days}/7 ימים · ${r.minutes} דקות · ${r.newWords} מילים חדשות`)),
      el('span', { class: 'pill flame', html: icons.flame() + `<span>${profile.current_streak}</span>` }))));
}
