// Tap & Name — מסתכלים על תמונה, מגלים איך קוראים לכל דבר, ואז מזהים: "לחץ על ה-nose" ו"איך קוראים לזה?".
import { el, icons } from '../ui.js';
import { fx } from '../fx/index.js';
import { buildScene } from '../scene.js';
import { makeVerdict, shuffle } from './kit.js';
import { canLockLandscape, enterLandscape, leaveLandscape } from '../orientation.js';


export async function play({ host, ctx, items }) {
  const answers = [];
  const total = items.length;
  try {
    for (let n = 0; n < total; n++) {
      ctx.setProgress(n / total);
      answers.push(...await playScene({ host, ctx, scene: items[n], base: n / total, share: 1 / total }));
    }
  } finally { leaveLandscape(); } // אם נעלו לרוחב, משחררים בסוף המשחק
  ctx.setProgress(1);
  const correct = answers.filter((a) => a.correct).length;
  const avgMs = answers.length ? Math.round(answers.reduce((s, a) => s + a.ms, 0) / answers.length) : null;
  return { total: answers.length, correct, avgMs, answers };
}

async function playScene({ host, ctx, scene, base, share }) {
  const wordOf = (id) => ctx.content.byKey.get(`word:${id}`);
  const stage = el('div', { class: 'stage' + (scene.photo ? ' photo-stage' : ''), style: { gap: '12px' } });
  host.replaceChildren(stage);
  const view = await buildScene(scene, wordOf);
  const label = el('div', { class: 'scene-label' }, 'לחץ על כל דבר בתמונה');
  const head = el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, `Tap & Name · ${scene.title}`);
  stage.append(head, el('h2', { class: 'h2' }, scene.he), view.el, label);
  if (scene.photo) {
    // תמונה גדולה יותר כשהמסך לרוחב: רמז לסיבוב (רק כשהטלפון עומד), ובאנדרואיד כפתור שמסובב בלחיצה
    stage.append(el('div', { class: 'rotate-hint' },
      el('span', {}, 'סובב את הטלפון לרוחב כדי לראות את התמונה גדולה (ובדוק שנעילת הסיבוב כבויה)'),
      canLockLandscape() && el('button', { class: 'chip-btn', type: 'button', onclick: () => enterLandscape() }, 'מסך מלא לרוחב')));
  }

  // ---- שלב ראשון: גילוי. לוחצים ושומעים את השם ----
  view.setMissHandler(() => { label.textContent = 'לא זיהיתי כלום כאן. נסה על חפץ אחר'; });
  const found = new Set();
  const ready = el('button', { class: 'btn btn-primary lg', type: 'button', style: { marginTop: 'auto' }, disabled: true }, 'מוכן לשחק');
  await new Promise((resolve) => {
    view.setHandler((id) => {
      const w = view.spots.get(id).word;
      found.add(id);
      view.clearMarks(); view.mark(id, 'lit');
      label.innerHTML = '';
      label.append(el('span', { class: 'ltr word-big', style: { fontSize: '28px' } }, w.en), ' · ', el('span', { class: 'he' }, w.he));
      ctx.speak(w.en);
      fx.tap();
      ready.disabled = found.size < Math.min(3, view.spots.size);
    });
    ready.addEventListener('click', () => { fx.tap(); resolve(); });
    stage.append(ready);
  });
  view.clearMarks();
  view.setHandler(null);
  view.el.classList.add('quiz'); // בחידון לא מסמנים איפה אפשר ללחוץ
  view.setMissHandler(null);
  stage.querySelector('.rotate-hint')?.remove();

  // ---- שלב שני: חידון ----
  ready.remove();
  const ids = shuffle([...view.spots.keys()], ctx.rng); // כל הנקודות בתמונה יוצאות לשאלה
  const answers = [];
  const panelBox = el('div', { style: { marginTop: 'auto' } });
  const prompt = el('div', { class: 'scene-prompt' });
  stage.replaceChildren(head, el('h2', { class: 'h2' }, scene.he), view.el, prompt, panelBox);
  const verdict = makeVerdict(panelBox, ctx);

  for (let k = 0; k < ids.length; k++) {
    ctx.setProgress(base + share * ((k + 1) / (ids.length + 1)));
    const id = ids[k];
    const target = view.spots.get(id);
    const mode = k % 2 === 0 ? 'tap' : 'name';
    const t0 = Date.now();
    view.clearMarks();
    let ok = false; // האם מצא/ענה נכון (מה שמוצג לילד)
    let scored = false; // האם נכון בניסיון הראשון (מה שנספר בציון)
    let tapped = null;

    if (mode === 'tap') {
      const say = () => ctx.speak(target.word.en);
      prompt.replaceChildren(el('div', { class: 'tap-q' },
        el('button', { class: 'icon-btn lilac', type: 'button', 'aria-label': 'השמע', style: { width: '48px', height: '48px' }, onclick: say, html: icons.speaker(24) }),
        el('span', {}, 'לחץ על: '), el('b', { class: 'ltr word-big', style: { fontSize: '28px' } }, target.word.en)));
      setTimeout(say, 250);
      let tries = 0;
      await new Promise((resolve) => {
        const handler = (spot) => {
          if (spot === id) { tapped = spot; ok = true; scored = tries === 0; resolve(); return; }
          // לחיצה על פריט לא נכון: איקס אדום ורטט מיד, והשאלה ממשיכה
          tries += 1;
          ctx.state.combo = 0;
          view.flashWrong(spot);
          fx.wrong(view.spots.get(spot).nodes[0]);
          prompt.querySelector('.tap-hint')?.remove();
          prompt.append(el('div', { class: 'tap-hint' }, tries >= 2 ? 'לא זה. נראה לך איפה זה.' : 'לא זה. נסה שוב!'));
          if (tries >= 2) resolve();
        };
        view.setHandler(handler);
        view.setMissHandler(() => {
          prompt.querySelector('.tap-hint')?.remove();
          prompt.append(el('div', { class: 'tap-hint neutral' }, 'לא זיהיתי חפץ כאן. נסה במקום אחר'));
        });
      });
      view.setHandler(null);
      view.setMissHandler(null);
    } else {
      view.spotlight(id);
      const others = shuffle([...view.spots.values()].filter((s) => s.id !== id), ctx.rng).slice(0, 2);
      const opts = shuffle([target, ...others], ctx.rng);
      const buttons = opts.map((o) => el('button', { class: 'opt ltr', type: 'button' }, o.word.en));
      prompt.replaceChildren(el('div', { class: 'tap-q' }, 'איך קוראים לזה?'), el('div', { class: 'opt-grid name-opts', style: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' } }, buttons));
      const i = await new Promise((resolve) => buttons.forEach((b, idx) => b.addEventListener('click', () => resolve(idx), { once: true })));
      ok = opts[i].id === id;
      scored = ok;
      buttons.forEach((b, idx) => { b.disabled = true; if (opts[idx].id === id) b.classList.add('ok'); else if (idx === i) b.classList.add('bad'); });
      tapped = id;
    }
    const ms = Date.now() - t0;
    if (ok) {
      view.markTapped(id, 'ok');
    } else {
      // טעות שנייה: קודם רואים את האיקס האדום על מה שנלחץ, ואחרי חצי שנייה מבליטים את התשובה הנכונה בסגול (לא אדום ולא ירוק)
      if (mode === 'tap') {
        await new Promise((r) => setTimeout(r, 550)); view.clearMarks(); view.spotlight(id);
        await new Promise((r) => setTimeout(r, 900)); // זמן להסתכל על התשובה הנכונה לפני החלון
      }
    }
    answers.push({ key: scene.key, correct: scored, ms });
    await verdict(view.spots.get(tapped || id).nodes[0], ok, { say: target.word.en, text: `${target.word.en} = ${target.word.he}` });
    panelBox.replaceChildren();
  }
  return answers;
}
