// effects.js — אנימציות משחקיות: ניצוצות, קונפטי, קפיצה, רעד, טקסט צף.
// נעשה בעזרת Web Animations API. מכבד "הפחתת תנועה" במכשיר.
const COLORS = ['#6C3BF5', '#D93370', '#FFC23D', '#0F8A6F', '#F59F00', '#2D7FE8'];
const rand = (a, b) => a + Math.random() * (b - a);
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function layer() {
  let l = document.getElementById('fx-layer');
  if (!l) {
    l = document.createElement('div');
    l.id = 'fx-layer';
    l.className = 'fx-layer';
    l.setAttribute('aria-hidden', 'true');
    document.body.append(l);
  }
  return l;
}

function centerOf(target) {
  const r = target.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** פיצוץ ניצוצות סביב אלמנט. */
export function burst(target, { count = 14, colors = COLORS } = {}) {
  if (reduced() || !target) return;
  const { x, y } = centerOf(target);
  const host = layer();
  for (let i = 0; i < count; i++) {
    const s = document.createElement('i');
    const size = rand(7, 13);
    s.className = 'spk' + (i % 3 === 0 ? ' diamond' : '');
    s.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;background:${colors[i % colors.length]}`;
    host.append(s);
    const angle = (i / count) * Math.PI * 2 + rand(-0.3, 0.3);
    const dist = rand(45, 95);
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    s.animate(
      [
        { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.2) rotate(200deg)`, opacity: 0 },
      ],
      { duration: rand(500, 850), easing: 'cubic-bezier(.2,.8,.3,1)' },
    ).onfinish = () => s.remove();
  }
}

/** כוכבים שמתפרצים מאלמנט (תשובה נכונה בשיחה). */
export function starBurst(target, { count = 9 } = {}) {
  if (reduced() || !target) return;
  const { x, y } = centerOf(target);
  const host = layer();
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.textContent = '⭐';
    s.style.cssText = `position:fixed;left:${x}px;top:${y}px;font-size:${Math.round(rand(18, 30))}px;pointer-events:none;line-height:1`;
    host.append(s);
    const angle = (i / count) * Math.PI * 2 + rand(-0.3, 0.3);
    const dist = rand(60, 130);
    s.animate(
      [
        { transform: 'translate(-50%,-50%) scale(0.3) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(1.1) rotate(160deg)`, opacity: 0 },
      ],
      { duration: rand(700, 1000), easing: 'cubic-bezier(.2,.8,.3,1)' },
    ).onfinish = () => s.remove();
  }
}

/** קונפטי נופל מלמעלה על כל המסך. */
export function confetti({ count = 80 } = {}) {
  if (reduced()) return;
  const host = layer();
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    const wd = rand(7, 12);
    p.className = 'spk piece';
    p.style.cssText = `left:${rand(0, w)}px;top:-16px;width:${wd}px;height:${wd * rand(1, 2)}px;background:${COLORS[i % COLORS.length]}`;
    host.append(p);
    const sway = rand(-80, 80);
    p.animate(
      [
        { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${sway}px, ${h + 40}px) rotate(${rand(300, 900)}deg)`, opacity: 1 },
      ],
      { duration: rand(1600, 3000), delay: rand(0, 500), easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' },
    ).onfinish = () => p.remove();
  }
}

/** קפיצה קטנה ("פופ") לאלמנט. */
export function pop(target, scale = 1.12) {
  if (reduced() || !target?.animate) return;
  target.animate(
    [{ transform: 'scale(1)' }, { transform: `scale(${scale})` }, { transform: 'scale(1)' }],
    { duration: 280, easing: 'ease-out' },
  );
}

/** רעד עדין (לטעות). */
export function shake(target) {
  if (reduced() || !target?.animate) return;
  target.animate(
    [
      { transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' },
      { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' },
    ],
    { duration: 340, easing: 'ease-in-out' },
  );
}

/** טקסט שצף למעלה ונעלם, למשל "+10". */
export function floatText(target, text, { color = '#6C3BF5' } = {}) {
  if (!target) return;
  const { x, y } = centerOf(target);
  const t = document.createElement('div');
  t.className = 'float-text';
  t.textContent = text;
  t.style.cssText = `left:${x}px;top:${y}px;color:${color}`;
  layer().append(t);
  const a = t.animate(
    [
      { transform: 'translate(-50%,-50%) scale(0.6)', opacity: 0 },
      { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%,-220%) scale(1)', opacity: 0 },
    ],
    { duration: reduced() ? 600 : 1100, easing: 'ease-out' },
  );
  a.onfinish = () => t.remove();
}

/** פס הודעה גדול באמצע המסך, למשל "3 ברצף!". */
export function banner(text) {
  const b = document.createElement('div');
  b.className = 'combo-banner';
  b.textContent = text;
  layer().append(b);
  const a = b.animate(
    [
      { transform: 'translate(-50%,-50%) scale(0.5)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.1)', opacity: 1, offset: 0.2 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.7 },
      { transform: 'translate(-50%,-80%) scale(1)', opacity: 0 },
    ],
    { duration: reduced() ? 700 : 1100, easing: 'ease-out' },
  );
  a.onfinish = () => b.remove();
}

export function vibrate(pattern) {
  try { navigator.vibrate?.(pattern); } catch (e) { /* לא נתמך */ }
}
