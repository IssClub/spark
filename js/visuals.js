// visuals.js — הדמיות לשאלות: הפכים והשוואות. כל פריט מקבל ציור (איורי Twemoji הקיימים או SVG פשוט בקוד)
// שמראה את הכוונה, בלי מילים. מפרטים:
//   { pair:[a,b] }          שני איורים שונים (הפכים)
//   { scale:'icon', hi:'a' } אותו איור בשני גדלים (hi = איזה צד גדול)
//   { svg:'glass', levels }  ציור בקוד
//   { seq:[x,y,z] }          שלושה איורים בעלייה (בסיס, יותר, הכי)
//   { scale:'icon', dir:'up'|'down' } להשוואות: אותו איור בגדלים עולים/יורדים
import { el } from './ui.js';

const IMG = (name) => `content/img/${name}.svg`;

// ---------- ציורים בקוד (תיבה 100x100) ----------
const SVG = {
  glass: (v) => `<path d="M26 14h48l-6 74a6 6 0 0 1-6 5H38a6 6 0 0 1-6-5z" fill="#fff" stroke="#6C3BF5" stroke-width="4" stroke-linejoin="round"/>
    ${v > 0 ? `<clipPath id="gc${v}"><path d="M28 14h44l-6 72a5 5 0 0 1-5 4H39a5 5 0 0 1-5-4z"/></clipPath><rect x="20" y="${90 - 74 * v}" width="60" height="${74 * v + 4}" fill="#4FC3F7" clip-path="url(#gc${v})"/>` : ''}`,
  thick: (v) => `<rect x="${50 - 38 * v}" y="22" width="${76 * v}" height="56" rx="4" fill="#F4A261" stroke="#A8581A" stroke-width="3"/>`,
  road: (v) => `<rect x="${50 - 40 * v}" y="6" width="${80 * v}" height="88" fill="#6B6B7B"/><path d="M50 12v14M50 40v14M50 68v14" stroke="#fff" stroke-width="3" stroke-dasharray="1 0"/>`,
  deep: (v) => `<rect x="10" y="10" width="80" height="80" rx="6" fill="#E3F2FD" stroke="#6C3BF5" stroke-width="3"/><rect x="12" y="${88 - 74 * v}" width="76" height="${74 * v}" fill="#4FC3F7"/><path d="M50 ${88 - 74 * v}V88" stroke="#0B3C6B" stroke-width="3"/>`,
  yes: () => `<circle cx="50" cy="50" r="38" fill="#2EC4A6"/><path d="M30 52l14 14 26-30" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  no: () => `<circle cx="50" cy="50" r="38" fill="#E5334A"/><path d="M34 34l32 32M66 34L34 66" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`,
};

// ---------- מפרטי הפכים: מפתח a_b ----------
export const OPPOSITES = {
  big_small: { scale: 'apple', hi: 'a' }, long_short: { scale: 'pencil', hi: 'a' },
  hot_cold: { pair: ['fire', 'snow'] }, new_old: { pair: ['gift', 'trash_can'] }, fast_slow: { pair: ['rabbit', 'turtle'] },
  happy_sad: { pair: ['happy', 'sad'] }, easy_difficult: { pair: ['thumb', 'mountain'] }, clean_dirty: { pair: ['soap', 'pig'] },
  heavy_light: { pair: ['rock', 'cloud'] }, strong_weak: { pair: ['gorilla', 'ant'] }, quiet_loud: { pair: ['sleep', 'trumpet'] },
  full_empty: { svg: 'glass', levels: [1, 0] }, good_bad: { pair: ['medal', 'angry'] }, rich_poor: { pair: ['money', 'coin'] },
  wet_dry: { pair: ['rain', 'desert'] }, dark_bright: { pair: ['moon', 'sun'] }, sweet_sour: { pair: ['candy', 'lemon'] },
  thick_thin: { svg: 'thick', levels: [1, 0.3] }, wide_narrow: { svg: 'road', levels: [1, 0.3] }, cheap_expensive: { pair: ['coin', 'diamond'] },
  safe_dangerous: { pair: ['house', 'crocodile'] }, early_late: { pair: ['sunrise', 'moon'] }, beautiful_ugly: { pair: ['flower', 'cockroach'] },
  interesting_boring: { pair: ['excited', 'bored'] }, sick_healthy: { pair: ['sick', 'apple'] }, true_false: { svg: ['yes', 'no'] },
  deep_shallow: { svg: 'deep', levels: [1, 0.3] }, soft_hard: { pair: ['teddy_bear', 'rock'] }, open_closed: { pair: ['door', 'lock'] },
  correct_wrong: { svg: ['yes', 'no'] }, friendly_unfriendly: { pair: ['friends', 'angry'] }, brave_scared: { pair: ['superhero', 'scared'] },
  polite_rude: { pair: ['prince', 'silly'] }, tidy_messy: { pair: ['folder', 'newspaper'] }, lucky_unlucky: { pair: ['star', 'lightning'] },
  possible_impossible: { svg: ['yes', 'no'] }, comfortable_uncomfortable: { pair: ['sofa', 'cactus'] }, honest_dishonest: { pair: ['angel', 'vampire'] },
  awake_asleep: { pair: ['excited', 'sleep'] }, busy_free: { pair: ['computer', 'beach'] },
};

// ---------- מפרטי השוואה: מפתח id ----------
export const DEGREES = {
  big: { scale: 'apple', dir: 'up' }, small: { scale: 'apple', dir: 'down' }, tall: { scale: 'man', dir: 'up' }, short: { scale: 'pencil', dir: 'down' },
  long: { scale: 'pencil', dir: 'up' }, high: { scale: 'mountain', dir: 'up' }, low: { scale: 'mountain', dir: 'down' }, heavy: { scale: 'rock', dir: 'up' },
  new: { scale: 'star', dir: 'up' }, cheap: { scale: 'coin', dir: 'down' },
  fast: { seq: ['bicycle', 'car', 'rocket'] }, slow: { seq: ['rabbit', 'turtle', 'snail'] }, old: { seq: ['boy', 'man', 'grandfather'] },
  young: { seq: ['man', 'boy', 'baby'] }, hot: { seq: ['sun', 'fire', 'volcano'] }, cold: { seq: ['ice', 'snow', 'snowman'] },
  good: { seq: ['thumb', 'medal', 'trophy'] }, bad: { seq: ['sad', 'angry', 'ghost'] }, clean: { seq: ['sponge', 'soap', 'shower'] },
  strong: { seq: ['worm', 'man', 'gorilla'] }, easy: { seq: ['puzzle', 'thumb', 'happy'] }, happy: { seq: ['happy', 'funny', 'excited'] },
  funny: { seq: ['happy', 'funny', 'clown'] }, busy: { seq: ['notebook', 'computer', 'factory'] }, early: { seq: ['sun', 'sunrise', 'rooster'] },
  late: { seq: ['sunset', 'moon', 'sleep'] }, beautiful: { seq: ['flower', 'rose', 'rainbow'] }, interesting: { seq: ['book', 'movie', 'telescope'] },
  difficult: { seq: ['puzzle', 'mountain', 'volcano'] }, expensive: { seq: ['coin', 'money', 'diamond'] }, dangerous: { seq: ['fire', 'shark', 'volcano'] },
  important: { seq: ['star', 'medal', 'crown'] }, popular: { seq: ['boy', 'friends', 'stadium'] }, famous: { seq: ['singer', 'star', 'movie'] },
  comfortable: { seq: ['chair', 'sofa', 'bed'] }, delicious: { seq: ['bread', 'pizza', 'ice_cream'] },
};

export const opposite_key = (item) => `${item.a}_${item.b}`;

/** כל שמות האיורים שהמפרטים מפנים אליהם (לבדיקת קיום קבצים). */
export function iconsUsed() {
  const out = new Set();
  for (const s of [...Object.values(OPPOSITES), ...Object.values(DEGREES)]) {
    for (const n of [...(s.pair || []), ...(s.seq || []), ...(typeof s.scale === 'string' ? [s.scale] : [])]) out.add(n);
  }
  return [...out];
}

// ---------- בניית לוחות ----------
function panel({ icon, svg, scale = 1, caption = '', mark = false }) {
  const art = svg
    ? el('div', { class: 'vis-art', html: `<svg viewBox="0 0 100 100" aria-hidden="true" style="width:100%;height:100%">${svg}</svg>` })
    : el('div', { class: 'vis-art' }, el('img', { src: IMG(icon), alt: '', style: { height: `${Math.round(scale * 100)}%` } }));
  const cap = el('div', { class: 'vis-cap ltr' }, caption);
  return Object.assign(el('div', { class: `vis-panel${mark ? ' top' : ''}` }, art, cap), { setCaption: (t) => { cap.textContent = t; } });
}

function row(panels) {
  const node = el('div', { class: 'vis-row', dir: 'ltr' }, panels);
  node.showCaptions = (words) => panels.forEach((p, i) => p.setCaption(words[i] ?? ''));
  return node;
}

/** לוח אחד להפך: side = 'a' | 'b'. מחזיר null אם אין מפרט. */
export function oppositePanel(item, side, caption = '') {
  const s = OPPOSITES[opposite_key(item)];
  if (!s) return null;
  const i = side === 'a' ? 0 : 1;
  if (s.pair) return panel({ icon: s.pair[i], caption });
  if (s.scale) return panel({ icon: s.scale, scale: (s.hi === side ? 1 : 0.4), caption });
  if (Array.isArray(s.svg)) return panel({ svg: SVG[s.svg[i]](), caption });
  return panel({ svg: SVG[s.svg](s.levels[i]), caption });
}

/** שורת שני הלוחות של ההפך (כתוביות אחרי תשובה: row.showCaptions([a, b])). */
export function oppositeRow(item) {
  const a = oppositePanel(item, 'a'); const b = oppositePanel(item, 'b');
  return a && b ? row([a, b]) : null;
}

const STEP = { up: [0.5, 0.75, 1], down: [0.85, 0.62, 0.4] };
/** שורת ההשוואה: n = 2 (בסיס, יותר) או 3 (עד הכי). הכי מסומן. row.showCaptions([base, comp, sup]). */
export function degreeRow(item, n = 3) {
  const s = DEGREES[item.id];
  if (!s) return null;
  const panels = [];
  for (let i = 0; i < n; i++) {
    const top = i === n - 1;
    panels.push(s.seq ? panel({ icon: s.seq[i], scale: 1, mark: top && n === 3 }) : panel({ icon: s.scale, scale: STEP[s.dir][i], mark: top && n === 3 }));
  }
  return row(panels);
}
