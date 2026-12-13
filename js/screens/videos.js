// סרטונים באנגלית: בוחרים סרטון, צופים (YouTube בהטמעה), ועונים על שאלות הבנה. XP על תשובות נכונות.
import { el, icons, toast } from '../ui.js';
import { getActiveProfile } from '../auth.js';
import { awardXp } from '../data.js';
import { fx } from '../fx/index.js';
import { videoProblems, embedUrl, scoreAnswers } from '../video-logic.js';

/** רשימת הסרטונים התקינים מ-content/videos.json (אין קובץ או שגיאה = רשימה ריקה). */
export async function loadVideos() {
  try {
    const res = await fetch('content/videos.json', { cache: 'no-cache' });
    if (!res.ok) return [];
    return (await res.json()).filter((v) => !videoProblems(v).length);
  } catch { return []; }
}

export function videosScreen({ go }) {
  const root = el('div', { class: 'screen', style: { gap: '14px' } });
  const back = () => el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => go('home'), html: icons.back() });
  root.append(back(), el('p', { class: 'muted' }, 'רגע...'));
  loadVideos().then((videos) => list(videos));
  return root;

  function list(videos) {
    root.replaceChildren(back(), el('h1', { class: 'h1' }, 'סרטונים באנגלית'),
      el('p', { class: 'muted' }, 'צופים, ואז עונים על שאלות. אפשר להפעיל כתוביות בנגן.'),
      ...(videos.length
        ? videos.map((v) => el('button', { class: 'card dlg-pick', type: 'button', onclick: () => watch(videos, v) },
            el('div', { class: 'h3', style: { fontSize: '18px' } }, v.title),
            el('div', { class: 'small muted' }, `${v.titleHe || ''}${v.titleHe ? ' · ' : ''}רמה ${v.level ?? 1} · ${v.questions.length} שאלות`)))
        : [el('p', { class: 'muted' }, 'עוד אין סרטונים. בקרוב!')]));
  }

  function watch(videos, v) {
    root.replaceChildren(
      el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'חזרה', onclick: () => list(videos), html: icons.back() }),
      el('h1', { class: 'h2' }, v.title),
      el('div', { class: 'video-frame' }, el('iframe', {
        src: embedUrl(v.yt), title: v.title, allow: 'accelerometer; encrypted-media; gyroscope; picture-in-picture', allowfullscreen: true, loading: 'lazy' })),
      el('button', { class: 'btn btn-primary', type: 'button', onclick: () => ask(videos, v) }, 'סיימתי לצפות, לשאלות'));
  }

  function ask(videos, v) {
    const answers = [];
    let i = 0;
    const show = () => {
      const q = v.questions[i];
      const state = { locked: false };
      root.replaceChildren(
        el('div', { class: 'small muted' }, `שאלה ${i + 1} מתוך ${v.questions.length}`),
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
              setTimeout(() => { i += 1; i < v.questions.length ? show() : finish(); }, 1100);
            } }, o);
            return btn;
          })));
    };
    const finish = async () => {
      const r = scoreAnswers(v.questions, answers);
      if (r.xp) awardXp(getActiveProfile().id, r.xp).catch(() => toast('לא הצלחנו לשמור את ה-XP', { error: true }));
      if (r.perfect) fx.win();
      root.replaceChildren(
        el('h1', { class: 'h1' }, r.perfect ? 'מעולה!' : 'כל הכבוד!'),
        el('p', {}, `${r.correct} מתוך ${r.total} נכונות, ו-${r.xp} XP`),
        el('button', { class: 'btn btn-primary', type: 'button', onclick: () => list(videos) }, 'לסרטונים'),
        el('button', { class: 'btn btn-ghost', type: 'button', onclick: () => go('home') }, 'לבית'));
    };
    show();
  }
}
