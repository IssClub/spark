// אתגר בין אחים: שליחה (קודם אני משחק, אחר כך האח/ות מנסים לנצח) וקבלה.
import { el, icons, toast, friendlyError } from '../ui.js';
import { fx, createMascot } from '../fx/index.js';
import { avatarNode } from '../avatars.js';
import { session, getActiveProfile, overallLevel } from '../auth.js';
import { loadContent } from '../content.js';
import { loadProgress, loadSkills, createChallenge, completeChallenge, declineChallenge, awardXp } from '../data.js';
import { createPlayContext } from '../playctx.js';
import { pickChallengeItems, challengeWinner, challengeXp } from '../challenge.js';

export function challengeScreen({ go }, params) {
  const profile = getActiveProfile();
  let aborted = false;
  const fill = el('i', { style: { width: '0%' } });
  const host = el('div', { class: 'session-host' });
  const exit = () => {
    if (!window.confirm('לצאת מהאתגר? הוא לא יישמר.')) return;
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
    const other = session.profiles.find((p) => p.id === (params.mode === 'send' ? params.toId : params.challenge.from_profile_id));
    const mySkills = Object.fromEntries(Object.entries(await loadSkills(profile.id)).map(([k, v]) => [k, v.level]));
    const rate = overallLevel(profile.id) < 2 ? 0.75 : 0.85;
    const ctx = createPlayContext({ content, skills: mySkills, rate, isAborted: () => aborted });
    ctx.setProgress = (f) => { fill.style.width = `${Math.round(f * 100)}%`; };

    let items;
    if (params.mode === 'send') {
      const [progress, theirSkills] = await Promise.all([loadProgress(profile.id), loadSkills(other.id)]);
      items = pickChallengeItems({ words: ctx.words, senderProgress: progress, receiverLevel: theirSkills.vocabulary?.level ?? 1 });
    } else {
      items = params.challenge.item_ids.map((k) => content.byKey.get(k)).filter(Boolean);
    }
    if (items.length < 4) { toast('אין מספיק מילים לאתגר עדיין', { error: true }); go('home'); return; }

    const sending = params.mode === 'send';
    const go2 = await intro({ other, items, sending, from: params.challenge?.from_score });
    if (!go2) {
      if (!sending) await declineChallenge(params.challenge.id).catch(() => {});
      go('home');
      return;
    }

    const mod = await import('../activities/word-match.js');
    const r = await mod.play({ host, ctx, items, rounds: items.length, retry: false });
    if (aborted) return;

    if (sending) {
      await createChallenge({ fromProfileId: profile.id, toProfileId: other.id, itemIds: items.map((i) => i.key), fromScore: r.correct });
      await awardXp(profile.id, challengeXp(r.correct, false)).catch(() => {});
      await result({ title: 'האתגר נשלח!', lines: [`קיבלת ${r.correct} מתוך ${items.length}`, `${other.display_name} יראה אותו במסך הבית ויקבל מילים ברמה שלו`], cheer: true });
    } else {
      const c = params.challenge;
      const winner = challengeWinner(c.from_score, r.correct);
      await completeChallenge(c.id, r.correct);
      await awardXp(profile.id, challengeXp(r.correct, winner === 'to')).catch(() => {});
      const title = winner === 'to' ? 'ניצחת!' : winner === 'tie' ? 'תיקו!' : `${other.display_name} ניצח הפעם`;
      await result({
        title, cheer: winner !== 'from',
        lines: [`${profile.display_name}: ${r.correct} · ${other.display_name}: ${c.from_score}`, winner === 'from' ? 'הפעם לא הצלחת. נסו שוב מחר!' : winner === 'to' ? 'כל הכבוד! בונוס XP על הניצחון' : 'שניכם שווים בכוחות'],
      });
    }
  }

  function intro({ other, items, sending, from }) {
    return new Promise((resolve) => {
      const mascot = createMascot({ size: 110 });
      host.replaceChildren(el('div', { class: 'stage', style: { alignItems: 'center', textAlign: 'center', paddingTop: '8px' } },
        avatarNode(other, 72), mascot.el,
        el('h1', { class: 'h1', style: { fontSize: '26px' } }, sending ? `אתגר ל${other.display_name}` : `${other.display_name} שלח לך אתגר!`),
        el('p', { class: 'muted', style: { fontSize: '17px', lineHeight: 1.5 } },
          sending ? `${items.length} מילים, ברמה של ${other.display_name}. קודם אתה משחק, ואז הוא ינסה לנצח את התוצאה שלך.`
            : `${items.length} מילים. ${other.display_name} קיבל ${from}. תצליח לנצח?`),
        el('button', { class: 'btn btn-yellow lg', type: 'button', style: { marginTop: 'auto' }, onclick: () => { fx.tap(); resolve(true); } }, 'יאללה!'),
        !sending && el('button', { class: 'link-btn', type: 'button', onclick: () => resolve(false) }, 'לא עכשיו (לדחות את האתגר)')));
    });
  }

  function result({ title, lines, cheer }) {
    return new Promise((resolve) => {
      const mascot = createMascot({ size: 110, mood: cheer ? 'cheer' : 'oops' });
      host.replaceChildren(el('div', { class: 'stage', style: { alignItems: 'center', textAlign: 'center', paddingTop: '16px' } },
        mascot.el, el('h1', { class: 'h1' }, title),
        ...lines.map((t) => el('p', { class: 'muted', style: { fontSize: '17px' } }, t)),
        el('button', { class: 'btn btn-primary lg', type: 'button', style: { marginTop: 'auto' }, onclick: () => { go('home'); resolve(); } }, 'חזרה לבית')));
      if (cheer) { fx.win(); mascot.jump(); }
    });
  }
}
