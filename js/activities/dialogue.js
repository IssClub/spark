// Dialogue — שיחה מול המחשב. המחשב מדבר, והילד עונה. קודם רק שומעים, ואפשר להציג טקסט ותרגום.
// שלב 1: עונים בבחירה מתוך כמה תשובות מתאימות. (שלב 2: גם בדיבור, ראו SPEC.)
import { el, icons } from '../ui.js';
import { fx } from '../fx/index.js';
import { shuffle } from './kit.js';

/** מספר התורות הארוך ביותר בשיחה, לפס ההתקדמות. */
export function maxTurns(d, id = d.start, seen = new Set()) {
  const node = d.nodes[id];
  if (!node || seen.has(id) || !node.replies?.length) return 0;
  const next = new Set(seen).add(id);
  return 1 + Math.max(...node.replies.map((r) => maxTurns(d, r.next, next)));
}

export async function play({ host, ctx, items }) {
  const d = items[0];
  const total = Math.max(1, maxTurns(d));
  const history = []; // { who: 'pc' | 'me', text }
  const answers = [];
  let id = d.start;
  for (let turn = 0; id && turn < 30; turn++) {
    const node = d.nodes[id];
    if (!node) break;
    ctx.setProgress(turn / (total + 1));
    const r = await askTurn({ host, ctx, d, node, history });
    history.push({ who: 'pc', text: node.say }, ...(r.reply ? [{ who: 'me', text: r.reply.en }] : []));
    if (!r.reply) break; // שורה אחרונה של המחשב
    answers.push({ key: d.key, correct: !r.usedTranslation, ms: r.ms });
    id = r.reply.next;
  }
  ctx.setProgress(1);
  const correct = answers.filter((a) => a.correct).length;
  const avgMs = answers.length ? Math.round(answers.reduce((s, a) => s + a.ms, 0) / answers.length) : null;
  return { total: answers.length, correct, avgMs, answers };
}

const bubble = (who, text) => el('div', { class: `bubble ${who}` }, el('span', { class: 'ltr' }, text));

function askTurn({ host, ctx, d, node, history }) {
  return new Promise((resolve) => {
    const isEnd = !node.replies?.length;
    const t0 = Date.now();
    let usedTranslation = false;
    const log = el('div', { class: 'chat' }, ...history.map((h) => bubble(h.who, h.text)));
    const textEl = el('div', { class: 'ltr say-text hidden' }, node.say);
    const heEl = el('div', { class: 'muted say-he hidden' }, node.he);
    const say = (slow) => ctx.speak(node.say, { slow });
    const toggle = (box, btn, onLabel, offLabel, onShow) => btn.addEventListener('click', () => {
      const hidden = box.classList.toggle('hidden');
      btn.textContent = hidden ? onLabel : offLabel;
      if (!hidden && onShow) onShow();
    });
    const showText = el('button', { class: 'chip-btn', type: 'button' }, 'הצג טקסט');
    const showHe = el('button', { class: 'chip-btn', type: 'button' }, 'תרגום');
    toggle(textEl, showText, 'הצג טקסט', 'הסתר טקסט');
    toggle(heEl, showHe, 'תרגום', 'הסתר תרגום', () => { usedTranslation = true; });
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
    } else {
      const replies = shuffle(node.replies, ctx.rng);
      const buttons = replies.map((r) => el('button', { class: 'opt ltr long', type: 'button', style: { textAlign: 'left' } },
        el('span', {}, r.en), el('span', { class: 'muted he-small' }, r.he)));
      stage.append(el('h3', { class: 'h3', style: { fontSize: '18px' } }, 'מה עונים?'),
        el('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } }, buttons));
      buttons.forEach((b, i) => b.addEventListener('click', () => {
        buttons.forEach((x) => { x.disabled = true; });
        b.classList.add('ok');
        fx.correct(b, { combo: 1 });
        ctx.speak(replies[i].en, { delay: 600 });
        setTimeout(() => resolve({ reply: replies[i], usedTranslation, ms: Date.now() - t0 }), 2200);
      }, { once: true }));
    }
    host.replaceChildren(stage);
    log.scrollTop = log.scrollHeight;
    setTimeout(() => say(false), 350);
  });
}
