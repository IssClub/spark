// טבלת אתגרים: ניצחונות, תיקו והפסדים מול כל יריב, ורשימת האתגרים האחרונים.
import { el, icons, toast, friendlyError } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { session, getActiveProfile } from '../auth.js';
import { listChallenges } from '../data.js';
import { headToHead } from '../challenge.js';

const RESULT = { win: ['ניצחת', 'var(--mint)'], loss: ['הפסדת', 'var(--red, #D6295A)'], tie: ['תיקו', 'var(--ink-2, #6B6290)'] };
const fmtDate = (iso) => { const d = new Date(iso); return `${d.getDate()}.${d.getMonth() + 1}`; };

export function challengeStatsScreen({ go }, params = {}) {
  const me = getActiveProfile();
  const others = session.profiles.filter((p) => p.id !== me.id);
  const body = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } }, el('div', { class: 'spinner', style: { alignSelf: 'center' } }));
  const chips = el('div', { class: 'tile-row', style: { gap: '10px', flexWrap: 'wrap' } });
  const node = el('div', { class: 'screen' },
    el('button', { class: 'icon-btn', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() }),
    el('h1', { class: 'h1' }, 'טבלת אתגרים'),
    others.length ? chips : el('p', { class: 'muted' }, 'אין עדיין פרופילים נוספים במשפחה.'),
    body,
    el('button', { class: 'btn btn-primary', type: 'button', style: { marginTop: 'auto' }, onclick: () => go('challengePick') }, 'שלח אתגר חדש'));
  if (!others.length) return node;

  let all = [];
  let current = params.oppId || others[0].id;
  load();
  return node;

  async function load() {
    try {
      const { incoming, outgoing } = await listChallenges(me.id);
      all = [...incoming, ...outgoing];
      // מתחילים מהיריב שיש איתו הכי הרבה אתגרים
      if (!params.oppId) current = [...others].sort((a, b) => headToHead(all, me.id, b.id).played - headToHead(all, me.id, a.id).played)[0].id;
      draw();
    } catch (e) { toast(friendlyError(e), { error: true }); body.replaceChildren(); }
  }

  function draw() {
    chips.replaceChildren(...others.map((p) => el('button', {
      class: 'chip-btn' + (p.id === current ? ' on' : ''), type: 'button', style: { display: 'flex', alignItems: 'center', gap: '8px' },
      onclick: () => { current = p.id; draw(); },
    }, avatarNode(p, 28), p.display_name)));
    const opp = others.find((p) => p.id === current);
    const h = headToHead(all, me.id, current);
    const tile = (n, label, bg, fg) => el('div', { class: 'stat-tile', style: { background: bg, color: fg } }, el('div', { class: 'stat-n' }, String(n)), el('div', { class: 'small' }, label));
    body.replaceChildren(
      el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' } },
        el('div', { style: { display: 'flex', alignItems: 'center', gap: '14px' } }, avatarNode(me, 56), el('span', { class: 'h3' }, 'מול'), avatarNode(opp, 56)),
        el('div', { style: { display: 'flex', width: '100%', gap: '10px', direction: 'rtl' } },
          tile(h.wins, `ניצחונות של ${me.display_name}`, '#DDF8F1', '#0B6B56'),
          tile(h.ties, 'תיקו', '#FFF2CC', '#8A5300'),
          tile(h.losses, `ניצחונות של ${opp.display_name}`, '#EEE6FF', '#5A2BE0')),
        h.waiting ? el('p', { class: 'small muted' }, (h.waiting === 1 ? 'אתגר אחד מחכה לתשובה' : `${h.waiting} אתגרים מחכים לתשובה`)) : null),
      h.rows.length
        ? el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
            el('div', { class: 'h3', style: { fontSize: '17px' } }, 'אתגרים אחרונים'),
            ...h.rows.slice(0, 12).map((r) => el('div', { class: 'task-row' },
              el('div', { class: 'small muted', style: { width: '44px' } }, fmtDate(r.date)),
              el('div', { style: { flex: 1 } },
                el('div', { style: { fontWeight: 600 } }, `${me.display_name} ${r.mine} · ${opp.display_name} ${r.theirs}`),
                el('div', { class: 'small muted' }, `${r.words} מילים · ${r.sentByMe ? 'שלחת' : `${opp.display_name} שלח`}`)),
              el('span', { style: { fontWeight: 700, color: RESULT[r.result][1] } }, RESULT[r.result][0]))))
        : el('p', { class: 'muted', style: { textAlign: 'center' } }, `עוד לא היו אתגרים מול ${opp.display_name}. מי שולח ראשון?`));
  }
}
