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
  const fire = (id) => handler && handler(id);

  if (scene.svg) {
    const res = await fetch(`content/scenes/${scene.svg}`);
    const holder = el('div', { class: 'scene-svg', html: await res.text() }); // SVG שלנו מהריפו, לא קלט מהמשתמש
    root.append(holder);
    for (const sp of scene.spots) {
      const nodes = [...holder.querySelectorAll(`[data-spot="${sp.id}"]`)];
      nodes.forEach((n) => { n.classList.add('spot'); n.addEventListener('click', () => fire(sp.id)); });
      spots.set(sp.id, { id: sp.id, word: wordOf(sp.w), nodes });
    }
  } else {
    for (const o of scene.objects) {
      const word = wordOf(o.w);
      const b = el('button', { class: 'spot obj', type: 'button', 'aria-label': word.en, style: { left: `${o.x}%`, top: `${o.y}%`, width: `${o.s}%` } },
        el('img', { src: word.img, alt: '' }));
      b.addEventListener('click', () => fire(o.w));
      root.append(b);
      spots.set(o.w, { id: o.w, word, nodes: [b] });
    }
  }
  return {
    el: root,
    spots,
    setHandler(fn) { handler = fn; },
    mark(id, cls, on = true) { spots.get(id)?.nodes.forEach((n) => n.classList.toggle(cls, on)); },
    clearMarks() { spots.forEach((sp) => sp.nodes.forEach((n) => n.classList.remove('pulse', 'ok', 'bad', 'lit'))); },
  };
}
