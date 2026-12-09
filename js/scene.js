// scene.js — בונה סצנה אינטראקטיבית: תמונה שבה כל חפץ או חלק גוף הוא אזור לחיץ.
// שני סוגים: compose (חפצים מהאיורים שלנו על רקע) ו-svg (ציור עם אזורים, כמו פנים וגוף).
import { el } from './ui.js';

/**
 * מחזיר { el, spots: Map(id -> { id, word, nodes[] }), onTap(fn), mark(id, cls, on) }
 * word: פריט המילה (en, he). wordOf(id) מחזירה אותו.
 */
export async function buildScene(scene, wordOf) {
  const root = el('div', { class: `scene scene-${scene.bg || 'svg'}` });
  const spots = new Map();
  let handler = null;
  let missHandler = null;
  let lastNode = null; // הצומת האחרון שנלחץ (איקס אדום רק עליו)
  const fire = (id, node = null) => { lastNode = node; if (handler) handler(id); };

  if (scene.svg) {
    const res = await fetch(`content/scenes/${scene.svg}`);
    const holder = el('div', { class: 'scene-svg', html: await res.text() }); // SVG שלנו מהריפו, לא קלט מהמשתמש
    root.append(holder);
    for (const sp of scene.spots) {
      const nodes = [...holder.querySelectorAll(`[data-spot="${sp.id}"]`)];
      nodes.forEach((n) => { n.classList.add('spot'); n.addEventListener('click', () => fire(sp.id)); });
      spots.set(sp.id, { id: sp.id, word: wordOf(sp.w), nodes });
    }
  } else if (scene.photo) {
    // צילום אמיתי עם אזורי לחיצה שקופים. at = [מרכז x, מרכז y, רוחב, גובה] באחוזים מהתמונה
    root.classList.add('scene-photo');
    root.style.setProperty('--ratio', String(scene.ratio));
    root.append(el('img', { class: 'scene-photo-img', src: `content/scenes/photos/${scene.photo}`, alt: '', draggable: 'false' }));
    for (const sp of scene.spots) {
      const word = wordOf(sp.w);
      // לא קטן מדי ללחיצה: לפחות 8% מרוחב התמונה, ובאותו גובה בפיקסלים
      const mk = (cls, [bx, by, bw, bh], shape) => {
        const w2 = Math.max(bw, 8), h2 = Math.max(bh, 8 * scene.ratio);
        const btn = el('button', {
          class: `spot hit ${shape || 'ellipse'}${cls}`, type: 'button', 'aria-label': word.en,
          style: { left: `${bx - w2 / 2}%`, top: `${by - h2 / 2}%`, width: `${w2}%`, height: `${h2}%` },
        });
        btn.addEventListener('click', () => fire(sp.id, btn));
        root.append(btn);
        return btn;
      };
      const b = mk('', sp.at, sp.shape);
      // עוד מופעים של אותו חפץ (כסאות, שולחנות, עצים): לחיצה עליהם נחשבת נכונה, בלי נקודת רמז נוספת
      const extra = (sp.more || []).map((m) => mk(' alt', m, m[4] || sp.shape));
      spots.set(sp.id, { id: sp.id, word, nodes: [b, ...extra] });
    }
    // לחיצה על מקום בלי אזור (קיר, רצפה, חפץ שלא הוגדר): גלים קטנים, כדי שהילד יידע שהלחיצה נקלטה. בלי עונש.
    root.addEventListener('click', (ev) => {
      if (ev.target.closest('.spot')) return;
      const r = root.getBoundingClientRect();
      const dot = el('span', { class: 'tap-ripple', style: { left: `${ev.clientX - r.left}px`, top: `${ev.clientY - r.top}px` } });
      root.append(dot);
      setTimeout(() => dot.remove(), 650);
      if (missHandler) missHandler();
    });
  } else {
    for (const o of scene.objects) {
      const word = wordOf(o.w);
      const b = el('button', { class: 'spot obj', type: 'button', 'aria-label': word.en, style: { left: `${o.x}%`, top: `${o.y}%`, width: `${o.s}%` } },
        el('img', { src: word.icon || word.img, alt: '' })); // בסצנות מאוירות האיור הקטן, לא הצילום
      b.addEventListener('click', () => fire(o.w));
      root.append(b);
      spots.set(o.w, { id: o.w, word, nodes: [b] });
    }
  }
  return {
    el: root,
    spots,
    setHandler(fn) { handler = fn; },
    setMissHandler(fn) { missHandler = fn; },
    /** שאלת "איך קוראים לזה?": מבליטים רק את החפץ הראשי ומחשיכים את שאר התמונה (בצילומים). */
    spotlight(id) {
      const sp = spots.get(id);
      if (!sp) return;
      if (root.classList.contains('scene-photo')) { sp.nodes[0].classList.add('spotlight'); root.classList.add('dim'); } else sp.nodes.forEach((n) => n.classList.add('pulse'));
    },
    /** סימון תוצאה (נכון/שגוי): על הצומת שנלחץ, ואם לא נלחץ אף אחד אז על הראשי. */
    markTapped(id, cls) {
      const all = spots.get(id)?.nodes || [];
      const node = lastNode && all.includes(lastNode) ? lastNode : all[0];
      (root.classList.contains('scene-photo') ? [node] : all).forEach((n) => n?.classList.add(cls));
    },
    mark(id, cls, on = true) { spots.get(id)?.nodes.forEach((n) => n.classList.toggle(cls, on)); },
    /** לחיצה שגויה: איקס אדום קצר על הפריט שנלחץ */
    flashWrong(id) {
      const all = spots.get(id)?.nodes || [];
      const nodes = lastNode && all.includes(lastNode) ? [lastNode] : all;
      nodes.forEach((n) => n.classList.add('x-mark'));
      setTimeout(() => nodes.forEach((n) => n.classList.remove('x-mark')), 900);
    },
    clearMarks() { root.classList.remove('dim'); lastNode = null; spots.forEach((sp) => sp.nodes.forEach((n) => n.classList.remove('pulse', 'ok', 'bad', 'lit', 'x-mark', 'spotlight'))); },
  };
}
