// מסך בית: מי אני, XP, רצף, והתרגול של היום.
// הכרטיסים של אתגר ומטרה משפחתית מוסתרים עד שלב 3 של הפרויקט (SPEC §13).
import { el, icons } from '../ui.js';
import { avatarNode } from '../avatars.js';
import { session, getActiveProfile, overallLevel } from '../auth.js';
import { isGuest } from '../guest.js';
import { listIncoming, loadFamilyGoal, loadWeekCorrect } from '../data.js';
import { weekKey, defaultTarget, sumCorrect, goalStatus, bonusDue, GOAL_BONUS_XP } from '../goal.js';
import { weekRange } from '../report.js';
import { loadVideos, accessFor } from './videos.js';
import { fx } from '../fx/index.js';
import { getSeen } from '../chat-seen.js';
import { unreadByKey, totalUnread } from '../chat-logic.js';
import { XP_PER_RANK } from '../constants.js';
import { listTasks, loadTaskContext, setTaskStatus, awardXp } from '../data.js';
import { parseTask, evaluateTask, dueLabel, TASK_XP } from '../tasks.js';
import { toast } from '../ui.js';
import { listChallenges } from '../data.js';
import { isOpenChallenge, challengeWinner } from '../challenge.js';

// מתהפך ל-true כשהמסך המתאים נבנה (מבחן מיקום: שלב 6, סשן: שלב 5)
const READY = { placement: true, session: true };

export function homeScreen({ go }) {
  const profile = getActiveProfile();
  const level = overallLevel(profile.id);
  const vocab = session.skills[profile.id]?.vocabulary;
  const guest = isGuest();

  const rank = Math.floor(profile.xp / XP_PER_RANK) + 1;
  const xpInRank = profile.xp % XP_PER_RANK;
  const subtitle = profile.placement_done
    ? `רמה ${level} · אוצר מילים ${(vocab ?? 1).toFixed(1)}`
    : `רמה ${level} · עוד בלי מבחן מיקום`;

  const header = el('div', { class: 'top-row' },
    guest ? avatarNode(profile, 46) : el('button', { class: 'avatar-btn', type: 'button', 'aria-label': 'שינוי אווטאר', onclick: () => go('avatarPick') }, avatarNode(profile, 46)),
    el('div', { style: { flex: 1, minWidth: 0 } },
      el('div', { class: 'h2', style: { fontSize: '21px' } }, `היי ${profile.display_name}!`),
      el('div', { class: 'small muted' }, subtitle)),
    el('span', { class: 'pill flame', 'aria-label': 'ימים ברצף', html: icons.flame() + `<span>${profile.current_streak}</span>` }),
    el('button', { class: 'menu-btn', type: 'button', 'aria-label': 'תפריט', onclick: () => go('menu') }, '⋮'));

  const xpSlim = el('div', { class: 'xp-slim' },
    el('div', { class: 'small muted', style: { display: 'flex', justifyContent: 'space-between' } },
      el('span', {}, `דרגה ${rank}`), el('span', { class: 'ltr' }, `${xpInRank} / ${XP_PER_RANK} XP`)),
    el('div', { class: 'bar' }, el('i', { style: { width: Math.round((xpInRank / XP_PER_RANK) * 100) + '%' } })));

  const needsPlacement = !profile.placement_done && READY.placement;
  const ready = needsPlacement ? READY.placement : READY.session;
  const step = (n, text) => el('div', { class: 'step' }, el('span', { class: 'step-num' }, n), text);
  const practice = el('div', { class: 'card purple practice home-hero' },
    el('div', { class: 'head' },
      el('span', { class: 'h3', style: { fontSize: '21px' } }, needsPlacement ? 'נתחיל במבחן קצר' : 'התרגול של היום'),
      el('span', { class: 'small', style: { color: '#F3EEFF' } }, needsPlacement ? 'כ-4 דקות' : 'בערך 10 דקות')),
    needsPlacement
      ? el('p', { style: { fontSize: '15px', lineHeight: 1.45, margin: 0 } }, 'כמה שאלות כמו משחק, כדי ש-Spark יכיר אותך ויתאים לך את התרגול.')
      : el('div', { class: 'steps' }, step(1, 'חזרה על מילים מהימים האחרונים'), step(2, 'מילים חדשות'), step(3, 'משחק')),
    el('button', { class: 'btn btn-yellow lg', disabled: !ready, onclick: () => go(needsPlacement ? 'placement' : 'session') }, 'בוא נתחיל'),
    needsPlacement && el('button', { class: 'link-btn', type: 'button', style: { color: '#F3EEFF', alignSelf: 'center' }, onclick: () => go('session') }, 'לדלג למבחן ולהתחיל לתרגל'));

  // אריחים: משחקים, שיחה, צ'אט (עם בועה), סרטונים (רק כשיש סרטונים מתאימים)
  const tile = (icon, label, sub, onclick, extra) => el('button', { class: 'home-tile', type: 'button', onclick },
    el('span', { class: 'tile-ico' }, el('img', { src: `content/img/${icon}.svg`, alt: '', width: 54, height: 54 }), extra),
    el('b', {}, label), el('span', { class: 'small muted' }, sub));
  const chatBadge = el('span', { class: 'chat-badge big', hidden: true });
  const tiles = el('div', { class: 'home-tiles' },
    tile('game', 'משחקים', 'בוחרים משחק בעצמם', () => go('games')),
    tile('chat-pair', 'שיחה', 'באנגלית, בקול', () => go('dialogue')),
    !guest && tile('envelope', 'צ\'אט משפחתי', 'הודעות באנגלית', () => go('chat'), chatBadge));
  loadVideos().then((videos) => {
    const { open, locked } = accessFor(profile, videos);
    if (open.length || locked.length) tiles.append(tile('movie', 'סרטונים', 'צופים ועונים', () => go('videos')));
  });
  if (!guest) watchChatBadge(chatBadge, profile);

  // שורה אחת: משימות, אתגרים ומטרה משפחתית (הפרטים במסך נפרד)
  const pill = (label, onclick) => { const count = el('span', { class: 'pill-count', hidden: true }); return { node: el('button', { class: 'home-pill', type: 'button', onclick }, label, count), count }; };
  const pTasks = pill('משימות', () => popup(node, 'משימות מההורים', (box) => fillTasks(box, profile, go), 'אין משימות כרגע'));
  const pChal = pill('אתגרים', () => popup(node, 'אתגרים', (box) => fillChallenges(box, profile, go), 'אין אתגרים כרגע'));
  const pGoal = pill('מטרה', () => popup(node, 'המטרה של המשפחה', (box) => fillGoal(box, profile), 'המטרה לא נטענה'));
  const pills = el('div', { class: 'home-pills' }, pTasks.node, pChal.node, pGoal.node);
  if (!guest) loadHomeSummary(profile).then((sum) => {
    const set = (p, n) => { p.count.hidden = !n; p.count.textContent = String(n); };
    set(pTasks, sum.tasks); set(pChal, sum.challenges);
    pGoal.count.hidden = false; pGoal.count.textContent = `${sum.goalPct}%`; pGoal.count.classList.add('green');
  });

  const node = el('div', { class: 'screen home-one' },
    header,
    guest && el('div', { class: 'card', style: { background: '#FFF2CC', color: '#8A5300', fontSize: '14px', padding: '8px 12px' } }, 'מצב אורח: ההתקדמות לא נשמרת.'),
    xpSlim, practice, tiles, !guest && pills);
  if (level === 1) node.dataset.beginner = '1';
  return node;
}

/** חלון קופץ בתוך מסך הבית: כותרת, תוכן שנטען (fill מחזיר Promise), והודעה אם נשאר ריק. */
function popup(host, title, fill, emptyText) {
  const body = el('div', { class: 'pop-body' }, el('div', { class: 'spinner', style: { margin: '12px auto' } }));
  const overlay = el('div', { class: 'pop-overlay', role: 'dialog', onclick: (e) => { if (e.target === overlay) overlay.remove(); } },
    el('div', { class: 'pop-card' },
      el('div', { class: 'pop-head' }, el('b', { style: { fontSize: '19px' } }, title),
        el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'סגירה', onclick: () => overlay.remove(), html: icons.close() })),
      body));
  host.append(overlay);
  const content = el('div');
  Promise.resolve(fill(content)).then(() => {
    body.replaceChildren(content.childElementCount ? content : el('p', { class: 'muted', style: { textAlign: 'center' } }, emptyText));
  });
}

/** סיכום למסך הבית: כמה משימות פתוחות, אתגרים ממתינים, ואחוז המטרה המשפחתית (וחגיגה עם בונוס אם הושגה). */
async function loadHomeSummary(profile) {
  const out = { tasks: 0, challenges: 0, goalPct: 0 };
  try { out.tasks = (await listTasks(profile.id)).length; } catch { /* ללא רשת */ }
  try {
    if (session.profiles.length > 1) out.challenges = (await listChallenges(profile.id)).incoming.filter((c) => isOpenChallenge(c)).length;
  } catch { /* ללא רשת */ }
  try { out.goalPct = (await computeGoal(profile)).st.pct; } catch { /* ללא רשת */ }
  return out;
}

/** מצב המטרה המשפחתית של השבוע, ותביעת בונוס XP פעם אחת (עם חגיגה). */
async function computeGoal(profile) {
  const wk = weekKey();
  const [goal, rows] = await Promise.all([loadFamilyGoal(wk), loadWeekCorrect(weekRange().start)]);
  const learners = session.profiles.filter((p) => p.kind !== 'parent').length;
  const sums = sumCorrect(rows);
  const st = goalStatus(goal?.target ?? defaultTarget(learners), sums);
  const claimKey = `spark.goalBonus.${profile.id}.${wk}`;
  let bonus = false;
  if (bonusDue(st, sums.byProfile[profile.id] || 0, localStorage.getItem(claimKey))) {
    localStorage.setItem(claimKey, '1');
    awardXp(profile.id, GOAL_BONUS_XP).catch(() => localStorage.removeItem(claimKey));
    fx.win(); toast(`🎉 המשפחה הגיעה ליעד! קיבלת ${GOAL_BONUS_XP} XP`);
    bonus = true;
  }
  return { st, sums, bonus };
}

/** משימות פתוחות מההורים: כותרת, התקדמות, ומשימה חופשית עם כפתור "ביצעתי". */
export async function fillTasks(box, profile, go) {
  try {
    const tasks = await listTasks(profile.id);
    if (!tasks.length) { box.replaceChildren(); return; }
    const ctx = await loadTaskContext(profile.id, tasks);
    const rows = tasks.slice(0, 3).map((t) => {
      const kind = parseTask(t).type;
      const prog = evaluateTask(t, ctx);
      const right = kind === 'free'
        ? el('button', { class: 'btn-outline', type: 'button', onclick: async (e) => {
            e.currentTarget.disabled = true;
            try { await setTaskStatus(t.id, 'done'); await awardXp(profile.id, TASK_XP); toast(`כל הכבוד! +${TASK_XP} XP`); go('home'); }
            catch (err) { e.currentTarget.disabled = false; toast('לא הצלחנו לשמור. נסה שוב', { error: true }); }
          } }, 'ביצעתי')
        : el('span', { class: 'ltr', style: { fontWeight: 700, color: 'var(--primary)' } }, `${prog.current}/${prog.total}`);
      return el('div', { class: 'task-row' },
        el('div', { style: { flex: 1 } }, el('div', { style: { fontWeight: 600 } }, t.title),
          t.due_date && el('div', { class: 'small muted' }, `עד ${dueLabel(t.due_date)}`),
          kind !== 'free' && el('div', { class: 'bar', style: { marginTop: '6px' } }, el('i', { style: { width: `${Math.round((prog.current / prog.total) * 100)}%` } }))),
        right);
    });
    box.replaceChildren(el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      el('div', { class: 'h3', style: { fontSize: '17px' } }, 'משימות מההורים'), ...rows));
  } catch (e) { box.replaceChildren(); }
}

const SEEN_KEY = 'spark.seenChallenges';
const seenIds = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'); } catch (e) { return []; } };
const markSeen = (id) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seenIds(), id].slice(-100))); } catch (e) { /* לא קריטי */ } };

/** אתגרים: מה שקיבלתי (לקבל), תוצאות של אתגרים ששלחתי, וכפתור לשלוח אתגר חדש. */
export async function fillChallenges(box, profile, go) {
  const byId = (id) => session.profiles.find((p) => p.id === id);
  const sendBtn = el('button', { class: 'btn-outline', type: 'button', style: { alignSelf: 'center' }, onclick: () => go('challengePick') }, 'שלח אתגר');
  try {
    if (session.profiles.length < 2) { box.replaceChildren(); return; }
    const { incoming, outgoing } = await listChallenges(profile.id);
    const rows = [];
    for (const c of incoming.filter((x) => isOpenChallenge(x)).slice(0, 2)) {
      const from = byId(c.from_profile_id);
      if (!from) continue;
      rows.push(el('div', { class: 'task-row' }, avatarNode(from, 44),
        el('div', { style: { flex: 1 } }, el('div', { style: { fontWeight: 600 } }, `${from.display_name} שלח לך אתגר!`), el('div', { class: 'small muted' }, `${c.item_ids.length} מילים · מותאם לרמה שלך`)),
        el('button', { class: 'btn-outline', type: 'button', onclick: () => go('challenge', { mode: 'accept', challenge: c }) }, 'קבל')));
    }
    for (const c of outgoing.filter((x) => x.status === 'completed' && !seenIds().includes(x.id)).slice(0, 2)) {
      const to = byId(c.to_profile_id);
      if (!to) continue;
      const w = challengeWinner(c.from_score, c.to_score);
      const text = w === 'tie' ? 'תיקו' : w === 'from' ? 'ניצחת!' : `${to.display_name} ניצח`;
      rows.push(el('div', { class: 'task-row' }, avatarNode(to, 44),
        el('div', { style: { flex: 1 } }, el('div', { style: { fontWeight: 600 } }, `תוצאת האתגר ל${to.display_name}: ${text}`), el('div', { class: 'small muted' }, `${profile.display_name} ${c.from_score} · ${to.display_name} ${c.to_score}`)),
        el('button', { class: 'link-btn', type: 'button', onclick: () => { markSeen(c.id); go('home'); } }, 'סגור')));
    }
    // אתגרים ששלחתי וממתינים לתשובה: שיהיה ברור שהם בדרך
    for (const c of outgoing.filter((x) => isOpenChallenge(x)).slice(0, 2)) {
      const to = byId(c.to_profile_id);
      if (to) rows.push(el('div', { class: 'small muted' }, `האתגר ל${to.display_name} מחכה לתשובה (קיבלת ${c.from_score})`));
    }
    box.replaceChildren(el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      el('div', { class: 'h3', style: { fontSize: '17px' } }, 'אתגרים'), ...rows,
      el('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' } }, sendBtn,
        el('button', { class: 'btn-outline', type: 'button', onclick: () => go('challengeStats') }, 'טבלת אתגרים'))));
  } catch (e) { box.replaceChildren(); }
}


/** בועת הודעות חדשות על כרטיס הצ'אט: נבדקת בפתיחה ובכל 20 שניות כל עוד המסך פתוח. */
function watchChatBadge(badge, profile) {
  const check = async () => {
    try {
      const n = totalUnread(unreadByKey(await listIncoming(profile.id), profile.id, getSeen(profile.id)));
      badge.hidden = n === 0; badge.textContent = n > 9 ? '9+' : String(n);
    } catch { /* בלי רשת: בלי בועה */ }
  };
  check(); // בפעם הראשונה המסך עוד לא מוצג, לכן הבדיקה אינה תלויה ב-isConnected
  const timer = setInterval(() => { if (!badge.isConnected) return clearInterval(timer); check(); }, 20000);
}

/** כרטיס המטרה המשפחתית (במסך משימות ואתגרים): התקדמות משותפת ותורמים. */
export async function fillGoal(box, profile) {
  try {
    const { st } = await computeGoal(profile);
    const names = st.top.slice(0, 3).map((t) => `${session.profiles.find((p) => p.id === t.id)?.display_name || '?'} ${t.n}`).join(' · ');
    box.replaceChildren(el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
        el('b', {}, 'המטרה של המשפחה השבוע'), el('span', { class: 'small muted ltr' }, `${st.total} / ${st.target}`)),
      el('div', { class: 'bar' }, el('i', { style: { width: `${st.pct}%` } })),
      st.done ? el('div', { class: 'small', style: { fontWeight: 700 } }, 'המטרה הושגה! כל הכבוד לכולם') : el('div', { class: 'small muted' }, `עוד ${st.left} תשובות נכונות ביחד`),
      names && el('div', { class: 'small muted' }, `תורמים: ${names}`)));
  } catch { /* בלי רשת: בלי כרטיס */ }
}
