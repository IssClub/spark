// בחירת משחק: במקום לעבור את התרגול המלא, הלומד בוחר משחק בעצמו ומשחק כמה שהוא רוצה.
// כל משחק נשמר כמו סשן קצר: התקדמות לפריטים, XP ורצף ימים.
import { el, icons, toast, friendlyError } from '../ui.js';
import { fx, createMascot } from '../fx/index.js';
import { getActiveProfile, overallLevel } from '../auth.js';
import { loadContent } from '../content.js';
import { loadProgress, loadSkills, saveSession } from '../data.js';
import { buildBonusOptions, xpFor, nextStreak, localDate } from '../engine.js';
import { ACTIVITIES } from '../activities/catalog.js';
import { createPlayContext } from '../playctx.js';
import { srs } from '../srs.js';

export function gamesScreen({ go }) {
  const profile = getActiveProfile();
  let aborted = false;
  let playing = false;
  const fill = el('i', { style: { width: '0%' } });
  const host = el('div', { class: 'session-host' }, el('div', { class: 'stage', style: { alignItems: 'center', justifyContent: 'center' } }, el('div', { class: 'spinner' })));
  const exit = () => {
    if (playing && !window.confirm('לצאת מהמשחק? ההתקדמות במשחק הזה לא תישמר.')) return;
    aborted = true;
    go('home');
  };
  const node = el('div', { style: { display: 'flex', flexDirection: 'column', flex: 1 } },
    el('div', { class: 'session-head' },
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'יציאה', onclick: exit, html: icons.close() }),
      el('div', { class: 'bar thick mint', style: { flex: 1 } }, fill)),
    host);
  if (overallLevel(profile.id) === 1) node.dataset.beginner = '1';
  run().catch((e) => { if (!aborted) { console.error(e); toast(friendlyError(e), { error: true }); go('home'); } });
  return node;

  async function run() {
    const content = await loadContent();
    const [progress, skillRows] = await Promise.all([loadProgress(profile.id), loadSkills(profile.id)]);
    const skills = Object.fromEntries(Object.entries(skillRows).map(([k, v]) => [k, v.level]));
    const ctx = createPlayContext({ content, skills, rate: overallLevel(profile.id) < 2 ? 0.75 : 0.85, isAborted: () => aborted });
    ctx.setProgress = (f) => { fill.style.width = `${Math.round(Math.max(0, Math.min(1, f)) * 100)}%`; };

    for (let round = 0; round < 50 && !aborted; round++) {
      // כל המשחקים שמתאימים לרמה, לפי סדר הקטלוג. פריטים חדשים בכל פעם.
      const order = new Map(ACTIVITIES.map((a, i) => [a.id, i]));
      const options = buildBonusOptions({ skills, progress, items: content.items, activities: ACTIVITIES })
        .sort((a, b) => order.get(a.activity.id) - order.get(b.activity.id));
      if (!options.length) { toast('אין משחקים זמינים כרגע', { error: true }); go('home'); return; }
      fill.style.width = '0%';
      const choice = await pick(options, round > 0);
      if (!choice || aborted) { if (!aborted) go('home'); return; }

      playing = true;
      const startedAt = new Date();
      let r;
      try {
        const mod = await import(`../activities/${choice.activity.module.replace('./', '')}`);
        r = await mod.play({ host, ctx, items: choice.items });
      } catch (e) {
        console.error('game failed', choice.activity.id, e);
        playing = false;
        toast('המשחק לא עלה. נסה משחק אחר.', { error: true });
        continue;
      }
      playing = false;
      if (aborted) return;
      const saved = await save({ choice, r, startedAt, content, progress, skills });
      const again = await result({ r, xp: saved.xp });
      if (!again) { go('home'); return; }
    }
  }

  /** שומר משחק אחד כמו סשן קצר, ומעדכן את ההתקדמות המקומית כדי שהמשחק הבא יידע מה כבר נלמד. */
  async function save({ choice, r, startedAt, content, progress, skills }) {
    const now = new Date();
    const perItem = new Map();
    for (const a of r.answers) {
      const e = perItem.get(a.key) || { right: 0, total: 0, ms: [] };
      e.right += a.correct ? 1 : 0; e.total += 1; e.ms.push(a.ms);
      perItem.set(a.key, e);
    }
    const itemRows = [...perItem.entries()]
      .filter(([key]) => content.byKey.get(key) && content.byKey.get(key).kind !== 'dialogue') // שיחות לא נכנסות לחזרה מרווחת
      .map(([key, e]) => {
        const item = content.byKey.get(key);
        const ms = e.ms.reduce((s, x) => s + x, 0) / e.ms.length;
        const rating = srs.ratingFor({ correct: e.right / e.total >= 2 / 3, ms, selfRating: null });
        return { item_id: key, skill: item.skill, ...srs.review(progress.get(key) || null, rating, now) };
      });
    const xp = xpFor(r.correct);
    const streak = nextStreak(profile, localDate(now));
    const skill = choice.items[0].skill;
    const payload = {
      profileId: profile.id, startedAt: startedAt.toISOString(), xpEarned: xp,
      summary: { correct: r.correct, total: r.total, selfRating: null, steps: [{ activity: choice.activity.id, role: 'free', total: r.total, correct: r.correct }] },
      results: [{
        activity_type: choice.activity.id, skill, level_at_time: Math.round((skills[skill] ?? 1) * 100) / 100,
        items_total: r.total, items_correct: r.correct, avg_response_ms: r.avgMs, self_rating: null,
        details: { role: 'free', answers: r.answers },
      }],
      itemRows, skills: [], profile: { xp: profile.xp + xp, ...streak },
    };
    try { await saveSession(payload); } catch (e) { toast(friendlyError(e), { error: true }); }
    for (const row of itemRows) progress.set(row.item_id, row);
    return { xp };
  }

  function pick(options, again) {
    return new Promise((resolve) => {
      const mascot = createMascot({ size: 84, mood: 'cheer' });
      const cards = options.map((o) => el('button', { class: 'bonus-card', type: 'button', onclick: () => { fx.tap(); resolve(o); } },
        el('img', { src: `content/img/${o.activity.icon}.svg`, alt: '', width: 52, height: 52 }),
        el('span', {}, o.activity.he)));
      host.replaceChildren(el('div', { class: 'stage', style: { paddingTop: '8px' } },
        mascot.el,
        el('h2', { class: 'h1', style: { fontSize: '26px' } }, again ? 'עוד משחק?' : 'איזה משחק בא לך?'),
        el('p', { class: 'muted' }, 'בחר משחק, אפשר לשחק כמה שרוצים.'),
        el('div', { class: 'bonus-grid' }, cards),
        el('button', { class: 'btn btn-ghost', type: 'button', style: { marginTop: 'auto' }, onclick: () => resolve(null) }, 'חזרה למסך הבית')));
      mascot.jump();
    });
  }

  function result({ r, xp }) {
    return new Promise((resolve) => {
      const good = r.total ? r.correct / r.total >= 0.6 : true;
      const mascot = createMascot({ size: 100, mood: good ? 'cheer' : 'oops' });
      host.replaceChildren(el('div', { class: 'stage', style: { alignItems: 'center', textAlign: 'center', paddingTop: '16px' } },
        mascot.el,
        el('h1', { class: 'h1' }, good ? 'כל הכבוד!' : 'יפה שניסית!'),
        el('p', { class: 'muted', style: { fontSize: '17px' } }, `${r.correct} מתוך ${r.total} נכון`),
        el('p', { class: 'h3', style: { color: 'var(--mint)' } }, `+${xp} XP`),
        el('button', { class: 'btn btn-primary lg', type: 'button', style: { marginTop: 'auto' }, onclick: () => resolve(true) }, 'עוד משחק'),
        el('button', { class: 'link-btn', type: 'button', onclick: () => resolve(false) }, 'חזרה למסך הבית')));
      if (good) { fx.win(); mascot.jump(); }
    });
  }
}
