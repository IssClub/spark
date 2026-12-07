// משימה חדשה מהורה לילד: סשנים, מילים לתרגול, או משימה חופשית.
import { el, icons, field, setBusy, friendlyError } from '../ui.js';
import { session } from '../auth.js';
import { loadProgress, createTask } from '../data.js';
import { loadContent } from '../content.js';
import { encodeTask, taskTitle, dueDateFor } from '../tasks.js';

const DUE = [['today', 'היום'], ['tomorrow', 'מחר'], ['three', 'עוד 3 ימים'], ['weekend', 'סוף השבוע']];

export function taskNewScreen({ go }, { profileId }) {
  const child = session.profiles.find((p) => p.id === profileId);
  const fromProfile = session.profiles.find((p) => p.kind === 'parent') || child;
  let type = 'sessions';
  let target = 3;
  let due = 'weekend';
  const picked = new Set();
  const panel = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } });
  const error = el('p', { class: 'form-error', role: 'alert' });
  const submit = el('button', { class: 'btn btn-primary lg', type: 'submit' }, 'שליחת המשימה');
  const text = el('input', { class: 'input', maxlength: 80, placeholder: 'למשל: לקרוא ספר באנגלית 10 דקות' });
  const typed = el('input', { class: 'input ltr', placeholder: 'מילים באנגלית, מופרדות בפסיק' });
  let hard = [];
  let content = null;

  const seg = (items, current, on) => el('div', { class: 'seg' }, items.map(([v, label]) =>
    el('button', { type: 'button', class: v === current ? 'on' : '', onclick: () => on(v) }, label)));

  function draw() {
    const typeSeg = seg([['sessions', 'סשנים'], ['words', 'מילים'], ['free', 'חופשי']], type, (v) => { type = v; draw(); });
    let body;
    if (type === 'sessions') body = field('כמה סשנים?', seg([2, 3, 4, 5].map((n) => [n, String(n)]), target, (v) => { target = v; draw(); }), 'המשימה נסגרת אוטומטית כשהילד מסיים את כל הסשנים');
    else if (type === 'words') {
      body = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
        hard.length ? field('מילים שקשות לילד', el('div', { class: 'chips-row', style: { direction: 'ltr', justifyContent: 'flex-start' } }, hard.map((w) =>
          el('button', { type: 'button', class: 'chip-word' + (picked.has(w.key) ? ' picked' : ''), onclick: () => { picked.has(w.key) ? picked.delete(w.key) : picked.add(w.key); draw(); } }, w.label)))) : el('p', { class: 'small muted' }, 'עדיין אין מילים קשות. אפשר להקליד מילים.'),
        field('או הקלד מילים', typed, 'המנוע ישלב את המילים האלה בסשנים הקרובים'));
    } else body = field('מה המשימה?', text);
    panel.replaceChildren(el('div', { class: 'field' }, el('label', {}, 'סוג המשימה'), typeSeg), body,
      field('עד מתי?', seg(DUE, due, (v) => { due = v; draw(); })));
  }

  (async () => {
    try {
      content = await loadContent();
      const rows = [...(await loadProgress(profileId)).values()].filter((r) => r.lapses > 0 && r.item_id.startsWith('word:'))
        .sort((a, b) => b.lapses - a.lapses || b.difficulty - a.difficulty).slice(0, 10);
      hard = rows.map((r) => ({ key: r.item_id, label: content.byKey.get(r.item_id)?.en })).filter((w) => w.label);
    } catch (e) { /* בלי מילים קשות: אפשר להקליד */ }
    draw();
  })();
  draw();

  const onSubmit = async (ev) => {
    ev.preventDefault();
    error.textContent = '';
    let spec;
    if (type === 'sessions') spec = { type, target };
    else if (type === 'words') {
      const keys = new Set(picked);
      const unknown = [];
      for (const raw of typed.value.split(/[,،\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean)) {
        const w = content?.byKind('word').find((x) => x.en.toLowerCase() === raw);
        if (w) keys.add(w.key); else unknown.push(raw);
      }
      if (unknown.length) { error.textContent = `לא מצאתי במאגר: ${unknown.join(', ')}`; return; }
      if (!keys.size) { error.textContent = 'צריך לבחור או להקליד לפחות מילה אחת'; return; }
      spec = { type, keys: [...keys].slice(0, 12) };
    } else {
      if (!text.value.trim()) { error.textContent = 'צריך לכתוב מה המשימה'; return; }
      spec = { type, text: text.value.trim() };
    }
    const dueDate = dueDateFor(due);
    const words = spec.keys?.map((k) => content.byKey.get(k).en);
    setBusy(submit, true, 'שולח...');
    try {
      await createTask({
        fromProfileId: fromProfile.id, toProfileId: profileId, dueDate,
        title: taskTitle({ ...spec, words }), itemIds: encodeTask(spec),
      });
      go('parent');
    } catch (e) { error.textContent = friendlyError(e); setBusy(submit, false); }
  };

  return el('div', { class: 'screen' },
    el('button', { class: 'icon-btn', 'aria-label': 'חזרה', onclick: () => go('parent'), html: icons.back() }),
    el('h1', { class: 'h1' }, `משימה ל${child?.display_name ?? ''}`),
    el('form', { class: 'form', onsubmit: onSubmit, novalidate: true }, panel, error, submit));
}
