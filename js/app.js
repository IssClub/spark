// app.js — נקודת הכניסה.
// שלב 1: מסך בדיקת עיצוב זמני. בשלב 2 הוא מוחלף בלוגיקת כניסה ופרופילים.
import { el, render, icons, speak, toast } from './ui.js';

function designCheckScreen() {
  const row = (...c) => el('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } }, ...c);
  return el('div', { class: 'screen' },
    row(el('span', { html: icons.spark(30) }), el('span', { class: 'h2' }, 'Spark')),
    el('h1', { class: 'h1' }, 'בדיקת עיצוב'),
    el('div', { class: 'card big' },
      row(
        el('div', { class: 'avatar', style: { width: '52px', height: '52px', background: 'var(--primary)', fontSize: '22px' } }, 'א'),
        el('div', { style: { flex: 1 } }, el('div', { class: 'h3' }, 'היי איתי!'), el('div', { class: 'small muted' }, 'רמה 2 · אוצר מילים 2.4')),
        el('span', { class: 'pill flame', html: icons.flame() + '<span>5</span>' }),
      ),
    ),
    el('div', { class: 'card purple big', style: { display: 'flex', flexDirection: 'column', gap: '14px' } },
      el('div', { class: 'h3' }, 'התרגול של היום'),
      el('button', { class: 'btn btn-yellow lg', onclick: () => toast('הכפתור עובד') }, 'בוא נתחיל'),
    ),
    el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
      el('div', { class: 'small muted' }, 'התקדמות'),
      el('div', { class: 'bar' }, el('i', { style: { width: '64%' } })),
    ),
    row(
      el('div', { class: 'tile lilac', style: { flex: 1 } }, el('b', { class: 'ltr' }, '+40'), el('span', {}, 'XP')),
      el('div', { class: 'tile mint', style: { flex: 1 } }, el('b', {}, '3/3'), el('span', {}, 'נכונות')),
      el('div', { class: 'tile flame', style: { flex: 1 } }, el('b', {}, '6'), el('span', {}, 'ימים ברצף')),
    ),
    row(
      el('div', { class: 'ltr h2', style: { flex: 1 } }, 'apple'),
      el('button', { class: 'icon-btn lilac', 'aria-label': 'השמע', onclick: () => speak('apple'), html: icons.speaker() }),
    ),
    el('div', { class: 'fb ok' }, el('div', { class: 'fb-title' }, 'מעולה!'), el('div', {}, 'apple = תפוח')),
    el('button', { class: 'btn btn-primary lg' }, 'הבנתי, הלאה'),
    el('button', { class: 'btn btn-pink' }, 'עכשיו תבחן את אבא'),
    el('button', { class: 'btn btn-ghost' }, 'חזרה לבית'),
  );
}

render(designCheckScreen());
