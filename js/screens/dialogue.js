// שיחה מול המחשב: בוחרים שיחה, משחקים, ושומרים את התוצאה.
import { el, icons, toast, friendlyError } from '../ui.js';
import { fx, createMascot } from '../fx/index.js';
import { session, getActiveProfile, overallLevel } from '../auth.js';
import { loadContent } from '../content.js';
import { loadSkills, saveSession } from '../data.js';
import { createPlayContext } from '../playctx.js';
import { xpFor } from '../engine.js';
import { play } from '../activities/dialogue.js';

export function dialogueScreen({ go }) {
  const profile = getActiveProfile();
  let aborted = false;
  const fill = el('i', { style: { width: '0%' } });
  const host = el('div', { class: 'session-host' }, el('div', { class: 'stage', style: { alignItems: 'center', justifyContent: 'center' } }, el('div', { class: 'spinner' })));
  const exit = () => {
    if (host.dataset.playing && !window.confirm('לצאת מהשיחה? היא לא תישמר.')) return;
    aborted = true;
    go('home');
  };
  const node = el('div', { style: { display: 'flex', flexDirection: 'column', flex: 1 } },
    el('div', { class: 'session-head' },
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'יציאה', onclick: exit, html: icons.close() }),
      el('div', { class: 'bar thick mint', style: { flex: 1 } }, fill),
      el('button', { class: 'chip-btn', type: 'button', onclick: () => { aborted = true; go('voice', { back: 'dialogue' }); } }, 'קול')),
    host);
  if (overallLevel(profile.id) === 1) node.dataset.beginner = '1';
  run().catch((e) => { if (!aborted) { console.error(e); toast(friendlyError(e), { error: true }); go('home'); } });
  return node;

  async function run() {
    const content = await loadContent();
    const skillRows = await loadSkills(profile.id);
    const skills = Object.fromEntries(Object.entries(skillRows).map(([k, v]) => [k, v.level]));
    const level = skills.listening ?? 1;
    const list = content.byKind('dialogue').filter((d) => d.level <= Math.max(1, Math.ceil(level)));
    if (!list.length) {
      // אם בכלל אין שיחות, כנראה נטענה גרסה ישנה של האפליקציה
      toast(content.byKind('dialogue').length ? 'אין עדיין שיחות לרמה שלך' : 'השיחות עוד לא נטענו. סגור את האפליקציה ופתח אותה מחדש.', { error: true });
      go('home'); return;
    }
    const chosen = await pick(list);
    if (!chosen || aborted) return;

    const ctx = createPlayContext({ content, skills, rate: overallLevel(profile.id) < 2 ? 0.75 : 0.85, isAborted: () => aborted });
    ctx.setProgress = (f) => { fill.style.width = `${Math.round(f * 100)}%`; };
    host.dataset.playing = '1';
    const startedAt = new Date();
    const r = await play({ host, ctx, items: [chosen] });
    if (aborted) return;
    delete host.dataset.playing;

    const xp = xpFor(r.correct);
    const payload = {
      profileId: profile.id, startedAt: startedAt.toISOString(), xpEarned: xp,
      summary: { dialogue: chosen.key, correct: r.correct, total: r.total },
      results: [{
        activity_type: 'dialogue', skill: 'listening', level_at_time: Math.round(level * 100) / 100,
        items_total: r.total, items_correct: r.correct, avg_response_ms: r.avgMs, self_rating: null,
        details: { role: 'dialogue', dialogue: chosen.key, answers: r.answers },
      }],
      itemRows: [], skills: [], profile: { xp: profile.xp + xp },
    };
    const saving = saveSession(payload).catch((e) => { toast(friendlyError(e), { error: true }); });
    await result({ r, xp, saving });
  }

  function pick(list) {
    return new Promise((resolve) => {
      host.replaceChildren(el('div', { class: 'stage' },
        el('img', { src: 'content/img/chat-pair.svg', alt: '', width: 96, height: 96, style: { alignSelf: 'center' } }),
        el('h1', { class: 'h1', style: { fontSize: '26px', textAlign: 'center' } }, 'בוא נדבר קצת באנגלית!'),
        el('p', { class: 'muted', style: { textAlign: 'center' } }, 'בחר נושא. תקשיב, תענה, ותראה לאן השיחה מתקדמת. אפשר להקשיב כמה פעמים שרוצים.'),
        el('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
          list.map((d) => el('button', { class: 'card dlg-pick', type: 'button', onclick: () => { fx.tap(); resolve(d); } },
            el('span', { class: 'h3', style: { fontSize: '19px' } }, d.he),
            el('span', { class: 'small muted ltr' }, d.title)))),
        el('button', { class: 'link-btn', type: 'button', style: { marginTop: 'auto' }, onclick: () => { resolve(null); go('home'); } }, 'חזרה')));
    });
  }

  function result({ r, xp, saving }) {
    return new Promise((resolve) => {
      const mascot = createMascot({ size: 110, mood: 'cheer' });
      host.replaceChildren(el('div', { class: 'stage', style: { alignItems: 'center', textAlign: 'center', paddingTop: '16px' } },
        mascot.el, el('h1', { class: 'h1' }, 'איזו שיחה יפה!'),
        el('p', { class: 'muted', style: { fontSize: '17px' } }, `ענית על ${r.total} שאלות. ${r.correct} מהן נכון בניסיון הראשון.`),
        el('p', { class: 'h3', style: { color: 'var(--mint)' } }, `+${xp} XP`),
        el('button', { class: 'btn btn-primary lg', type: 'button', style: { marginTop: 'auto' }, onclick: async () => { await saving; go('home'); resolve(); } }, 'חזרה לבית')));
      fx.win(); mascot.jump();
    });
  }
}
