// Dialogue — שיחה מול המחשב. המחשב מדבר, והילד עונה: בדיבור (ברירת מחדל), בהקלדה/הכתבה, או בבחירה.
// בבחירה: תשובה נכונה אחת ושתיים שגויות, קרובות או רחוקות לפי הרמה.
import { el, icons } from '../ui.js';
import { fx } from '../fx/index.js';
import { judge } from '../speech-match.js';
import { listenSupport, listenOnce } from '../listen.js';
import { buildChoices, maxTurns } from '../dialogue-logic.js';

const MODE_KEY = 'spark.dialogueMode';
const MODE_LABEL = { voice: 'דיבור', type: 'הקלדה', choice: 'בחירה' };
const MAX_ATTEMPTS = 2;

export async function play({ host, ctx, items }) {
  const d = items[0];
  const total = Math.max(1, maxTurns(d));
  const level = ctx.skills?.listening ?? 1;
  const history = []; // { who: 'pc' | 'me', text }
  const answers = [];
  let id = d.start;
  for (let turn = 0; id && turn < 30; turn++) {
    const node = d.nodes[id];
    if (!node) break;
    ctx.setProgress(turn / (total + 1));
    const r = await askTurn({ host, ctx, d, node, history, level });
    history.push({ who: 'pc', text: node.say }, ...(r.reply ? [{ who: 'me', text: r.reply.en }] : []));
    if (!r.reply) break; // שורה אחרונה של המחשב
    answers.push({ key: d.key, correct: r.correct, ms: r.ms });
    id = r.reply.next;
  }
  ctx.setProgress(1);
  const correct = answers.filter((a) => a.correct).length;
  const avgMs = answers.length ? Math.round(answers.reduce((s, a) => s + a.ms, 0) / answers.length) : null;
  return { total: answers.length, correct, avgMs, answers };
}

const bubble = (who, text) => el('div', { class: `bubble ${who}` }, el('span', { class: 'ltr' }, text));

function askTurn({ host, ctx, d, node, history, level }) {
  return new Promise((resolve) => {
    const isEnd = !node.replies?.length;
    const t0 = Date.now();
    const log = el('div', { class: 'chat' }, ...history.map((h) => bubble(h.who, h.text)));
    const textEl = el('div', { class: 'ltr say-text hidden' }, node.say);
    const heEl = el('div', { class: 'muted say-he hidden' }, node.he);
    const say = (slow) => ctx.speak(node.say, { slow });
    const toggle = (box, btn, onLabel, offLabel) => btn.addEventListener('click', () => {
      const hidden = box.classList.toggle('hidden');
      btn.textContent = hidden ? onLabel : offLabel;
    });
    const showText = el('button', { class: 'chip-btn', type: 'button' }, 'הצג טקסט');
    const showHe = el('button', { class: 'chip-btn', type: 'button' }, 'תרגום');
    toggle(textEl, showText, 'הצג טקסט', 'הסתר טקסט');
    toggle(heEl, showHe, 'תרגום', 'הסתר תרגום');
    const pcCard = el('div', { class: 'prompt-card dlg-pc' },
      el('div', { class: 'ltr', style: { display: 'flex', alignItems: 'center', gap: '12px', justifyContent: 'center' } },
        el('button', { class: 'icon-btn lilac', type: 'button', 'aria-label': 'השמע', style: { width: '64px', height: '64px' }, onclick: () => say(false), html: icons.speaker(30) }),
        el('button', { class: 'chip-btn', type: 'button', onclick: () => say(true) }, 'לאט')),
      textEl, heEl,
      el('div', { class: 'tile-row', style: { gap: '8px', justifyContent: 'center' } }, showText, showHe));
    const stage = el('div', { class: 'stage' },
      el('div', { class: 'eyebrow', style: { color: 'var(--pink)' } }, `שיחה · ${d.he}`), log, pcCard);

    if (isEnd) {
      textEl.classList.remove('hidden'); heEl.classList.remove('hidden');
      showText.remove(); showHe.remove();
      stage.append(el('button', { class: 'btn btn-primary', type: 'button', style: { marginTop: 'auto' }, onclick: () => { fx.tap(); resolve({ reply: null }); } }, 'סיום'));
      host.replaceChildren(stage);
      log.scrollTop = log.scrollHeight;
      setTimeout(() => say(false), 350);
      return;
    }

    // ---- התשובה: דיבור / הקלדה / בחירה ----
    const support = listenSupport();
    const modes = [...(support.ok ? ['voice'] : []), 'type', 'choice'];
    let mode = localStorage.getItem(MODE_KEY);
    if (!modes.includes(mode)) mode = support.ok ? 'voice' : 'choice';
    const choices = buildChoices(node, level, ctx.rng);
    const correctTexts = node.replies.map((r) => r.en);
    const wrongTexts = [...(node.wrong?.near || []), ...(node.wrong?.far || [])].map((w) => w.en);
    let attempts = 0;
    let finished = false;
    let listening = false;

    const msg = el('div', { class: 'dlg-msg small' });
    const area = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } });
    const modeRow = el('div', { class: 'tile-row', style: { gap: '8px', direction: 'rtl' } });
    const say2 = (t) => { msg.textContent = t; };

    const done = (reply, correct, delay = 1500) => {
      if (finished) return; finished = true;
      area.querySelectorAll('button, input').forEach((x) => { x.disabled = true; });
      ctx.speak(reply.en, { delay: 500 });
      setTimeout(() => resolve({ reply, correct, ms: Date.now() - t0 }), delay);
    };
    const success = (reply) => {
      say2('יפה מאוד!');
      fx.correct(msg, { combo: 1 });
      done(reply, attempts === 0);
    };
    const failOnce = (heard) => {
      attempts += 1;
      if (attempts >= MAX_ATTEMPTS) {
        const ans = node.replies[0];
        say2(`אפשר לענות: \u2066${ans.en}\u2069`);
        fx.wrong(msg);
        done(ans, false, 3200);
      } else {
        say2(heard ? `שמעתי: \u2066${heard}\u2069. כמעט! נסה שוב.` : 'כמעט! נסה שוב.');
        fx.wrong(msg);
      }
    };
    const evaluate = (transcripts) => {
      const j = judge(transcripts, correctTexts, wrongTexts);
      if (j.ok) success(node.replies[j.index]); else failOnce(transcripts[0]);
    };

    function renderArea() {
      modeRow.replaceChildren(...modes.map((m) => el('button', {
        class: 'chip-btn' + (m === mode ? ' on' : ''), type: 'button', disabled: finished,
        onclick: () => { mode = m; localStorage.setItem(MODE_KEY, m); renderArea(); },
      }, MODE_LABEL[m])));
      if (mode === 'voice') {
        const mic = el('button', { class: 'btn btn-yellow lg', type: 'button', onclick: async () => {
          if (listening || finished) return;
          listening = true; mic.classList.add('listening'); say2('מקשיב...');
          const r = await listenOnce();
          listening = false; mic.classList.remove('listening');
          if (finished) return;
          if (r.ok) return evaluate(r.transcripts);
          if (r.error === 'not-allowed' || r.error === 'service-not-allowed') { say2('צריך לאשר גישה למיקרופון. אפשר לענות בהקלדה או בבחירה.'); mode = 'choice'; localStorage.setItem(MODE_KEY, mode); renderArea(); return; }
          say2(r.error === 'no-speech' ? 'לא שמעתי. לחץ ונסה שוב.' : 'לא הצלחתי להקשיב. אפשר לנסות שוב או לענות בבחירה.');
        } }, 'לחץ ודבר');
        area.replaceChildren(el('p', { class: 'muted small', style: { textAlign: 'center' } }, 'לחץ על הכפתור ואמור תשובה באנגלית.'), mic);
      } else if (mode === 'type') {
        const input = el('input', { class: 'input ltr', type: 'text', autocomplete: 'off', autocapitalize: 'sentences', placeholder: 'Type your answer' });
        const send = () => { const v = input.value.trim(); if (v && !finished) { evaluate([v]); input.value = ''; } };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } });
        area.replaceChildren(
          el('p', { class: 'muted small', style: { textAlign: 'center' } }, support.ok ? 'כותבים את התשובה באנגלית.' : 'כותבים באנגלית, או לוחצים על המיקרופון במקלדת ומכתיבים.'),
          input, el('button', { class: 'btn btn-primary', type: 'button', onclick: send }, 'שלח'));
      } else {
        const buttons = choices.map((c) => el('button', { class: 'opt ltr long', type: 'button', style: { textAlign: 'left' } },
          el('span', {}, c.en), el('span', { class: 'muted he-small' }, c.he)));
        buttons.forEach((b, i) => b.addEventListener('click', () => {
          if (finished) return;
          if (choices[i].correct) { b.classList.add('ok'); success(choices[i].reply); return; }
          b.classList.add('bad'); b.disabled = true;
          failOnce('');
          if (finished) buttons.forEach((x, k) => { if (choices[k].correct) x.classList.add('ok'); });
        }));
        area.replaceChildren(el('h3', { class: 'h3', style: { fontSize: '18px' } }, 'איזו תשובה מתאימה?'), ...buttons);
      }
    }
    renderArea();
    stage.append(area, msg, el('div', { style: { marginTop: 'auto' } }, modeRow));
    host.replaceChildren(stage);
    log.scrollTop = log.scrollHeight;
    setTimeout(() => say(false), 350);
  });
}
