// סרטונים באנגלית: הילד רואה סרטונים לפי הגיל שלו. אחרי שעבר בהצלחה את כולם, קבוצת הגיל הבאה מוצגת נעולה,
// ופתיחתה דורשת אישור הורה (קוד הורה + הסבר על התוכן). XP על תשובות נכונות.
import { el, icons, toast } from '../ui.js';
import { getActiveProfile, session } from '../auth.js';
import { awardXp } from '../data.js';
import { fx } from '../fx/index.js';
import { videoProblems, embedUrl, scoreAnswers, roundsFor, roundsLeft, pickRound, shuffleOptions, ROUND_SIZE } from '../video-logic.js';
import { videoAccess, ageOf, passed } from '../video-access.js';
import { loadResults, loadApprovals, saveResult, loadRounds, recordRound } from '../video-store.js';

/** רשימת הסרטונים התקינים מ-content/videos.json (אין קובץ או שגיאה = רשימה ריקה). */
export async function loadVideos() {
  try {
    const res = await fetch('content/videos.json', { cache: 'no-cache' });
    if (!res.ok) return [];
    return (await res.json()).filter((v) => !videoProblems(v).length);
  } catch { return []; }
}

/** רמת האנגלית לסרטונים: ממוצע הקשבה וקריאה (ואם אין, ממוצע כל המיומנויות). */
export function videoLevelOf(profile) {
  const sk = session.skills[profile.id] || {};
  const pick = [sk.listening, sk.reading].filter((x) => typeof x === 'number');
  const all = Object.values(sk).filter((x) => typeof x === 'number');
  const list = pick.length ? pick : all;
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : 1;
}

/** מה הפרופיל רשאי לראות לפי גיל ורמה: { open, locked }. */
export const accessFor = (profile, videos) =>
  videoAccess({ videos, age: ageOf(profile), level: videoLevelOf(profile), results: loadResults(profile.id), approvals: loadApprovals(profile.id) });

export function videosScreen({ go }) {
  const me = getActiveProfile();
  const root = el('div', { class: 'screen', style: { gap: '14px' } });
  const back = () => el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() });
  root.append(back(), el('p', { class: 'muted' }, 'רגע...'));
  loadVideos().then((videos) => list(videos));
  return root;

  function list(videos) {
    const { open, locked } = accessFor(me, videos);
    const results = loadResults(me.id);
    const rounds = loadRounds(me.id);
    const card = (v, lockedCard) => el('button', { class: 'card dlg-pick' + (lockedCard ? ' vid-locked' : ''), type: 'button', onclick: () => (lockedCard ? request(videos, v) : watch(videos, v)) },
      el('div', { class: 'h3', style: { fontSize: '18px' } }, (lockedCard ? '🔒 ' : '') + v.title),
      el('div', { class: 'small muted' }, `${v.titleHe || ''}${v.titleHe ? ' · ' : ''}${lockedCard ? `לגילאי ${v.ageMin}+ · דורש אישור הורה` : `רמה ${v.level ?? 1} · ${v.questions.length} שאלות`}`),
      !lockedCard && results[v.yt] && el('div', { class: 'small', style: { color: passed(results[v.yt]) ? 'var(--mint)' : 'var(--ink-2)', fontWeight: 700 } },
        `${passed(results[v.yt]) ? '✓ עברת' : 'נסית'}: ${results[v.yt].correct}/${results[v.yt].total}`),
      !lockedCard && el('div', { class: 'small muted' }, roundsLeft(v, rounds[v.yt]?.done || 0) ? `נותרו עוד ${roundsLeft(v, rounds[v.yt]?.done || 0)} פעמים להשלים` : 'השלמת את כל הפעמים'));
    root.replaceChildren(back(), el('h1', { class: 'h1' }, 'סרטונים באנגלית'),
      el('p', { class: 'muted' }, 'צופים, ואז עונים על שאלות. אפשר להפעיל כתוביות בנגן.'),
      ...(open.length ? open.map((v) => card(v, false)) : [el('p', { class: 'muted' }, 'כרגע אין סרטונים מתאימים לגיל ולרמה שלך. ככל שתתקדם בתרגול יופיעו עוד סרטונים.')]),
      locked.length && el('div', { class: 'small muted', style: { marginTop: '6px' } }, 'עברת בהצלחה את כל הסרטונים שלך! הסרטונים הבאים מיועדים לגיל גבוה יותר ודורשים אישור הורה:'),
      ...locked.map((v) => card(v, true)));
  }

  function request(videos, v) {
    root.replaceChildren(
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => list(videos), html: icons.back() }),
      el('h1', { class: 'h2' }, v.title),
      el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
        el('b', {}, `הסרטון הזה מיועד לגילאי ${v.ageMin} ומעלה`),
        el('p', { style: { margin: 0 } }, 'הנושא והשפה מתקדמים יותר, ויכול להיות שיש בו תוכן שלא תמיד מתאים לגילך. כדי לצפות בו צריך אישור של הורה.')),
      el('button', { class: 'btn btn-primary', type: 'button', onclick: () => go('parentGate', { next: 'videoApprove', nextParams: { yt: v.yt }, back: 'videos' }) }, 'העבר להורה לאישור'),
      el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => list(videos) }, 'לא עכשיו'));
  }

  function watch(videos, v) {
    const left = roundsLeft(v, loadRounds(me.id)[v.yt]?.done || 0);
    const frame = el('div', { class: 'video-frame' }, el('iframe', {
      src: embedUrl(v.yt), title: v.title, allow: 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen', allowfullscreen: true, loading: 'lazy' }));
    const exit = el('button', { class: 'vid-exit', type: 'button', 'aria-label': 'יציאה ממסך מלא', onclick: () => setFull(false) }, '✕ סגירה');
    frame.append(exit);
    // מסך מלא: במכשיר שתומך, מסך מלא אמיתי של הנגן עצמו. אחרת (אייפון) שכבה שחורה שממלאת את המסך, והנגן בתוכה
    // בגודל שמחושב ב-JS מהגודל האמיתי של השכבה (בלי תלות ביחידות vh/dvh ובלי טרנספורם), ביחס 16:9 וממורכז בתוך אזורי הבטיחות.
    const player = frame.querySelector('iframe');
    let manual = false;
    const isFull = () => frame.classList.contains('vid-full');
    function fit() {
      if (!isFull()) return;
      const cs = getComputedStyle(frame);
      const cw = frame.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const ch = frame.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const w = Math.floor(Math.min(cw, (ch * 16) / 9));
      player.style.width = `${w}px`; player.style.height = `${Math.floor((w * 9) / 16)}px`;
    }
    function enter() { frame.classList.add('vid-full'); requestAnimationFrame(fit); }
    function leave() { manual = false; frame.classList.remove('vid-full'); player.style.width = ''; player.style.height = ''; }
    async function setFull(on) {
      if (!on) { leave(); try { screen.orientation?.unlock?.(); if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* אין מה לשחרר */ } return; }
      if (player.requestFullscreen) {
        try { await player.requestFullscreen(); await screen.orientation?.lock?.('landscape').catch(() => {}); return; } catch { /* ננסה שכבה */ }
      }
      manual = true; enter();
    }
    // סיבוב הטלפון לרוחב: מסך מלא אוטומטי; חזרה לאורך: יציאה (אלא אם נכנסו ידנית)
    const onResize = () => {
      if (!frame.isConnected) { removeEventListener('resize', onResize); removeEventListener('orientationchange', onTurn); return; }
      const landscape = innerWidth > innerHeight && innerHeight < 520;
      if (landscape && !isFull()) enter(); else if (!landscape && isFull() && !manual) leave(); else fit();
    };
    const onTurn = () => setTimeout(onResize, 300);
    addEventListener('resize', onResize); addEventListener('orientationchange', onTurn);
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { try { screen.orientation?.unlock?.(); } catch { /* ok */ } } });
    setTimeout(onResize, 50); // אם כבר מסובבים לרוחב
    root.replaceChildren(
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => list(videos), html: icons.back() }),
      el('h1', { class: 'h2' }, v.title),
      frame,
      el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => setFull(true) }, 'מסך מלא (אפשר גם לסובב את הטלפון לרוחב)'),
      left
        ? el('div', { class: 'small muted', style: { textAlign: 'center' } }, `עוד ${left} ${left === 1 ? 'פעם' : 'פעמים'} להשלים את הסרטון (${Math.min(ROUND_SIZE, v.questions.length)} שאלות בכל פעם)`)
        : el('div', { class: 'small muted', style: { textAlign: 'center' } }, 'השלמת את הסרטון בכל הפעמים. אפשר לצפות שוב, בלי שאלות ובלי XP.'),
      left
        ? el('button', { class: 'btn btn-primary', type: 'button', onclick: () => ask(videos, v) }, 'סיימתי לצפות, לשאלות')
        : el('button', { class: 'btn btn-primary', type: 'button', onclick: () => list(videos) }, 'חזרה לסרטונים'));
  }

  function ask(videos, v) {
    const doneRounds = loadRounds(me.id)[v.yt] || { done: 0, seen: [] };
    const picked = pickRound(v, doneRounds.seen);
    const round = picked.map((k) => shuffleOptions(v.questions[k]));
    const answers = [];
    let i = 0;
    const show = () => {
      const q = round[i];
      const state = { locked: false };
      root.replaceChildren(
        el('div', { class: 'small muted' }, `שאלה ${i + 1} מתוך ${round.length}`),
        el('h2', { class: 'h2', dir: 'ltr', style: { textAlign: 'left' } }, q.q),
        q.qHe && el('div', { class: 'small muted' }, q.qHe),
        el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
          q.options.map((o, k) => {
            const btn = el('button', { class: 'opt', type: 'button', dir: 'ltr', onclick: () => {
              if (state.locked) return; state.locked = true;
              answers[i] = k;
              btn.classList.add(k === q.answer ? 'ok' : 'bad');
              if (k !== q.answer) btn.parentElement.children[q.answer].classList.add('ok');
              if (k === q.answer) fx.correct(btn); else fx.wrong(btn);
              setTimeout(() => { i += 1; i < round.length ? show() : finish(); }, 1100);
            } }, o);
            return btn;
          })));
    };
    const finish = async () => {
      const r = scoreAnswers(round, answers);
      saveResult(me.id, v.yt, r.correct, r.total);
      recordRound(me.id, v.yt, picked);
      if (r.xp) awardXp(me.id, r.xp).catch(() => toast('לא הצלחנו לשמור את ה-XP', { error: true }));
      if (r.perfect) fx.win();
      const ok = passed({ correct: r.correct, total: r.total });
      root.replaceChildren(
        el('h1', { class: 'h1' }, r.perfect ? 'מעולה!' : ok ? 'כל הכבוד!' : 'כמעט!'),
        el('p', {}, `${r.correct} מתוך ${r.total} נכונות, ו-${r.xp} XP`),
        !ok && el('p', { class: 'muted' }, 'כדי להיחשב "עברת בהצלחה" צריך לפחות 75% נכונות. אפשר לצפות ולנסות שוב.'),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => list(videos) }, 'לסרטונים'),
        el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => go('home') }, 'לבית'));
    };
    show();
  }
}
