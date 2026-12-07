// learn.js — כרטיסי לימוד לפריטים חדשים: מילה (עם תמונה ומשפט) ואות (עם צליל).
import { el, icons } from './ui.js';
import { fx } from './fx/index.js';
import { POS_LABELS, numberLabel } from './constants.js';

/** מציג כרטיס אחד אחרי השני. נפתר כשהילד עבר על כולם. */
export async function showLearn({ host, items, ctx }) {
  for (let i = 0; i < items.length; i++) {
    ctx.setProgress(i / items.length);
    await showCard({ host, item: items[i], index: i, total: items.length, ctx });
  }
  ctx.setProgress(1);
}

function showCard({ host, item, index, total, ctx }) {
  return new Promise((resolve) => {
    const next = el('button', { class: 'btn btn-primary lg', type: 'button', style: { marginTop: 'auto' }, onclick: () => { fx.tap(); resolve(); } },
      'הבנתי, הלאה');
    const stage = el('div', { class: 'stage' },
      cardFor(item, ctx, index, total),
      next);
    host.replaceChildren(stage);
    if (!['grammar', 'verbform', 'opposite', 'degree'].includes(item.kind)) setTimeout(() => ctx.speak(item.kind === 'letter' ? item.say : item.en, { slow: item.kind === 'sentence' }), 300);
  });
}

function cardFor(item, ctx, index, total) {
  if (item.kind === 'letter') return letterCard(item, ctx, index, total);
  if (item.kind === 'sentence') return sentenceCard(item, ctx, index, total);
  if (item.kind === 'grammar') return lessonCard(item, ctx, index, total);
  if (item.kind === 'verbform') return verbCard(item, ctx, index, total);
  if (item.kind === 'opposite') return oppositeCard(item, ctx, index, total);
  if (item.kind === 'degree') return degreeCard(item, ctx, index, total);
  return wordCard(item, ctx, index, total);
}

const speakBtn = (onclick, size = 24) =>
  el('button', { class: 'icon-btn lilac', type: 'button', 'aria-label': 'השמע', style: { width: '48px', height: '48px' }, onclick, html: icons.speaker(size) });

function wordCard(item, ctx, index, total) {
  return el('div', { class: 'stage', style: { animation: 'none', flex: 'initial' } },
    el('div', { class: 'eyebrow' }, `מילה חדשה · ${index + 1} מתוך ${total}`),
    el('div', { class: 'card big', style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '28px 20px' } },
      item.img
        ? el('img', { src: item.img, alt: '', width: 150, height: 150 })
        : item.value !== undefined
          ? el('div', { class: 'num-big ltr' }, numberLabel(item))
          : el('span', { class: 'pos-chip' }, POS_LABELS[item.pos] || 'מילה'),
      el('div', { class: 'ltr', style: { display: 'flex', alignItems: 'center', gap: '12px' } },
        el('span', { class: 'word-big' }, item.en), speakBtn(() => ctx.speak(item.en))),
      el('div', { class: 'muted', style: { fontSize: '24px', fontWeight: 600 } }, item.he)),
    el('div', { class: 'card', style: { display: 'flex', alignItems: 'center', gap: '12px' } },
      speakBtn(() => ctx.speak(item.ex, { slow: true }), 22),
      el('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', gap: '6px' } },
        el('div', { class: 'ltr', style: { fontSize: '17px', fontWeight: 500, textAlign: 'left' } }, item.ex),
        el('div', { class: 'muted', style: { fontSize: '14px' } }, item.exHe))));
}

function letterCard(item, ctx, index, total) {
  const word = ctx.content.byKey.get(item.wordKey);
  return el('div', { class: 'stage', style: { animation: 'none', flex: 'initial' } },
    el('div', { class: 'eyebrow' }, `אות חדשה · ${index + 1} מתוך ${total}`),
    el('div', { class: 'letter-card' },
      el('div', { class: 'ltr', style: { display: 'flex', alignItems: 'baseline', gap: '14px' } },
        el('span', { class: 'big' }, item.upper), el('span', { class: 'small-l' }, item.lower)),
      el('button', { class: 'speak-btn', type: 'button', 'aria-label': 'השמע את הצליל', onclick: () => ctx.speak(item.say), html: icons.speaker(34) })),
    word && el('div', { class: 'card', style: { display: 'flex', alignItems: 'center', gap: '14px' } },
      el('img', { src: word.img, alt: '', width: 72, height: 72 }),
      el('div', { style: { flex: 1, fontSize: '15px' } },
        'הצליל של ', el('b', { class: 'ltr' }, item.upper), ' הוא כמו ', el('b', {}, item.hintHe),
        ' — כמו בהתחלה של ', el('b', { class: 'ltr' }, word.en)),
      speakBtn(() => ctx.speak(word.en))));
}

function sentenceCard(item, ctx, index, total) {
  return el('div', { class: 'stage', style: { animation: 'none', flex: 'initial' } },
    el('div', { class: 'eyebrow' }, `משפט חדש · ${index + 1} מתוך ${total}`),
    el('div', { class: 'card big', style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '28px 20px', textAlign: 'center' } },
      el('div', { class: 'ltr', style: { display: 'flex', alignItems: 'center', gap: '12px' } },
        el('span', { style: { fontSize: '28px', fontWeight: 700, lineHeight: 1.3 } }, item.en), speakBtn(() => ctx.speak(item.en, { slow: true }))),
      el('div', { class: 'muted', style: { fontSize: '22px', fontWeight: 600 } }, item.he)));
}

function lessonCard(item, ctx, index, total) {
  return el('div', { class: 'stage', style: { animation: 'none', flex: 'initial' } },
    el('div', { class: 'eyebrow' }, `שיעור דקדוק · ${index + 1} מתוך ${total}`),
    el('div', { class: 'card big lesson-card' },
      el('h2', { class: 'h2 ltr', style: { marginBottom: '10px' } }, item.title),
      ...item.explain.map((t) => el('p', {}, t)),
      ...item.examples.map((x) => el('div', { class: 'lesson-ex' },
        speakBtn(() => ctx.speak(x.en, { slow: true }), 20),
        el('div', {}, el('div', { class: 'en ltr', style: { fontWeight: 600 } }, x.en), el('div', { class: 'muted small' }, x.he))))));
}

function verbCard(item, ctx, index, total) {
  const row = (label, form) => el('div', { class: 'lesson-ex' },
    speakBtn(() => ctx.speak(form), 20),
    el('div', { style: { flex: 1 } }, el('div', { class: 'muted small' }, label), el('div', { class: 'ltr', style: { fontSize: '26px', fontWeight: 700, textAlign: 'left' } }, form)));
  return el('div', { class: 'stage', style: { animation: 'none', flex: 'initial' } },
    el('div', { class: 'eyebrow' }, `פועל · ${index + 1} מתוך ${total}`),
    el('div', { class: 'card big lesson-card' },
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px' } },
        el('h2', { class: 'h2 ltr' }, item.base), el('span', { class: 'muted', style: { fontSize: '20px', fontWeight: 600 } }, item.he)),
      row('עכשיו', item.base), row('אתמול (עבר פשוט)', item.past), row('אחרי have / has', item.pp),
      el('p', { class: 'muted small', style: { marginTop: '10px' } }, item.irregular ? 'פועל לא סדיר: הצורות משתנות, וצריך לזכור אותן' : 'פועל רגיל: מוסיפים סיומת')),
    el('div', { class: 'card', style: { display: 'flex', alignItems: 'center', gap: '12px' } },
      speakBtn(() => ctx.speak(item.pastEx.replace('___', item.past), { slow: true }), 22),
      el('div', { class: 'ltr', style: { flex: 1, fontSize: '17px', textAlign: 'left' } }, item.pastEx.replace('___', item.past))));
}

function oppositeCard(item, ctx, index, total) {
  const side = (word, he) => el('div', { class: 'opp-side' },
    el('div', { class: 'ltr', style: { fontSize: '34px', fontWeight: 700 } }, word),
    el('div', { class: 'muted', style: { fontSize: '18px', fontWeight: 600 } }, he),
    speakBtn(() => ctx.speak(word), 22));
  return el('div', { class: 'stage', style: { animation: 'none', flex: 'initial' } },
    el('div', { class: 'eyebrow' }, `הפכים · ${index + 1} מתוך ${total}`),
    el('div', { class: 'card big opp-card' }, side(item.a, item.heA), el('div', { class: 'opp-arrow' }, '↔'), side(item.b, item.heB)));
}

function degreeCard(item, ctx, index, total) {
  const row = (label, form) => el('div', { class: 'lesson-ex' },
    speakBtn(() => ctx.speak(form), 20),
    el('div', { style: { flex: 1 } }, el('div', { class: 'muted small' }, label), el('div', { class: 'ltr', style: { fontSize: '24px', fontWeight: 700, textAlign: 'left' } }, form)));
  return el('div', { class: 'stage', style: { animation: 'none', flex: 'initial' } },
    el('div', { class: 'eyebrow' }, `השוואה · ${index + 1} מתוך ${total}`),
    el('div', { class: 'card big lesson-card' },
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '8px' } },
        el('h2', { class: 'h2 ltr' }, item.base), el('span', { class: 'muted', style: { fontSize: '20px', fontWeight: 600 } }, item.he)),
      row('רגיל', item.base), row('יותר', item.comp), row('הכי', `the ${item.sup}`),
      el('p', { class: 'muted small', style: { marginTop: '10px' } },
        item.type === 'long' ? 'שם תואר ארוך: מוסיפים מילה לפניו' : item.type === 'irregular' ? 'שם תואר מיוחד: צריך לזכור' : 'שם תואר קצר: מוסיפים סיומת')),
    el('div', { class: 'card', style: { display: 'flex', alignItems: 'center', gap: '12px' } },
      speakBtn(() => ctx.speak(item.ex.replace('___', item.comp), { slow: true }), 22),
      el('div', { class: 'ltr', style: { flex: 1, fontSize: '17px', textAlign: 'left' } }, item.ex.replace('___', item.comp))));
}
