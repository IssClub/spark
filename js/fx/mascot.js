// mascot.js — הקמע של Spark: כוכב קטן עם פנים שמגיב לתשובות.
// מצבים: happy (רגיל), cheer (חוגג), oops (מעודד אחרי טעות), wow (מופתע).
// זו גרסה ראשונה פשוטה: אפשר להחליף את הציור מבלי לשנות את שאר האפליקציה.
const star = (cx, cy, R, r, n = 5) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = (Math.PI / n) * i - Math.PI / 2;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return pts.join(' ');
};

const INK = '#2A1B4D';
const eyes = {
  open: `<ellipse cx="49" cy="60" rx="5" ry="7" fill="${INK}"/><ellipse cx="71" cy="60" rx="5" ry="7" fill="${INK}"/>
         <circle cx="51" cy="57" r="2" fill="#fff"/><circle cx="73" cy="57" r="2" fill="#fff"/>`,
  happy: `<path d="M43 63 Q49 54 55 63" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
          <path d="M65 63 Q71 54 77 63" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  big: `<circle cx="49" cy="60" r="7" fill="${INK}"/><circle cx="71" cy="60" r="7" fill="${INK}"/>
        <circle cx="51.5" cy="57" r="2.6" fill="#fff"/><circle cx="73.5" cy="57" r="2.6" fill="#fff"/>`,
  brows: `<path d="M42 55 L55 50" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
          <path d="M78 55 L65 50" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
};
const mouths = {
  smile: `<path d="M51 73 Q60 82 69 73" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  open: `<path d="M49 71 Q60 92 71 71 Z" fill="#7A1B3D" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
         <path d="M54 80 Q60 76 66 80 Q60 86 54 80Z" fill="#FF8FB1"/>`,
  soft: `<path d="M53 77 Q60 72 67 77" stroke="${INK}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  o: `<ellipse cx="60" cy="77" rx="4.5" ry="6" fill="#7A1B3D" stroke="${INK}" stroke-width="2.5"/>`,
};
const FACES = {
  happy: eyes.open + mouths.smile,
  cheer: eyes.happy + mouths.open,
  oops: eyes.open + eyes.brows + mouths.soft,
  wow: eyes.big + mouths.o,
};

export function createMascot({ size = 120, mood = 'happy' } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'mascot';
  wrap.style.width = wrap.style.height = size + 'px';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `
    <svg viewBox="0 0 120 120" width="${size}" height="${size}">
      <ellipse cx="60" cy="112" rx="26" ry="5" fill="#2A1B4D" opacity=".12"/>
      <g class="mascot-body">
        <polygon points="${star(60, 62, 52, 28)}" fill="#FFC23D" stroke="#FFC23D" stroke-width="10" stroke-linejoin="round"/>
        <polygon points="${star(60, 62, 52, 28)}" fill="none" stroke="#D99A0B" stroke-width="2" stroke-linejoin="round" opacity=".35" transform="translate(0 3)"/>
        <circle cx="41" cy="72" r="5.5" fill="#FF8FB1" opacity=".7"/><circle cx="79" cy="72" r="5.5" fill="#FF8FB1" opacity=".7"/>
        <g class="mascot-face"></g>
      </g>
    </svg>`;
  const face = wrap.querySelector('.mascot-face');
  const body = wrap.querySelector('.mascot-body');

  const api = {
    el: wrap,
    setMood(m) {
      face.innerHTML = FACES[m] || FACES.happy;
      wrap.dataset.mood = m;
    },
    /** קפיצה שמחה. */
    jump() {
      body.animate?.(
        [
          { transform: 'translateY(0) scale(1,1)' },
          { transform: 'translateY(6px) scale(1.08,0.92)', offset: 0.2 },
          { transform: 'translateY(-22px) scale(0.95,1.08)', offset: 0.55 },
          { transform: 'translateY(0) scale(1,1)' },
        ],
        { duration: 520, easing: 'ease-out' },
      );
    },
    /** מגיב לתוצאה ואז חוזר למצב רגיל. */
    react(kind) {
      if (kind === 'correct') { api.setMood('cheer'); api.jump(); }
      else if (kind === 'wrong') api.setMood('oops');
      else if (kind === 'wow') api.setMood('wow');
      clearTimeout(api._t);
      api._t = setTimeout(() => api.setMood('happy'), 1400);
    },
  };
  api.setMood(mood);
  return api;
}
