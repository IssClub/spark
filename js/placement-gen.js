// placement-gen.js — שאלות מבחן מיקום שנוצרות מרשימת המילים, כדי שבכל מבחן יהיו שאלות אחרות.
// כל שאלה באותו מבנה של content/placement.json. לוגיקה טהורה (נבדקת ב-tests/).

const shuffle = (arr, rng) => arr.map((v) => [rng(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
const imgId = (w) => w.img.split('/').pop().replace(/\.svg$/, '');
const usable = (w) => w.kind === 'word' && w.en && w.en.length >= 3 && w.he && w.pos !== 'question' && !/[\s/]/.test(w.en);

/** מסיחים: קודם מאותו נושא, ואז מאותה רמה, ואז מכל מקום. */
function distractors(word, pool, n, rng, key = (w) => w.en) {
  const taken = new Set([key(word)]);
  const same = shuffle(pool.filter((w) => w.key !== word.key && w.topic === word.topic), rng);
  const near = shuffle(pool.filter((w) => w.key !== word.key && Math.abs(w.level - word.level) <= 1), rng);
  const out = [];
  for (const w of [...same, ...near]) {
    if (out.length >= n) break;
    if (taken.has(key(w))) continue;
    taken.add(key(w)); out.push(w);
  }
  return out;
}

/** מייצר שגיאות כתיב אמינות למילה: החלפת אותיות סמוכות, אות כפולה, החלפת תנועה. */
export function misspellings(en, rng, n = 2) {
  const out = new Set();
  const letters = en.split('');
  const tries = [
    () => { const i = Math.floor(rng() * (letters.length - 1)); const a = [...letters]; [a[i], a[i + 1]] = [a[i + 1], a[i]]; return a.join(''); },
    () => { const i = Math.floor(rng() * letters.length); const a = [...letters]; a.splice(i, 0, a[i]); return a.join(''); },
    () => { const idx = letters.map((c, i) => ('aeiou'.includes(c) ? i : -1)).filter((i) => i >= 0); if (!idx.length) return en; const i = idx[Math.floor(rng() * idx.length)]; const a = [...letters]; a[i] = 'aeiou'.replace(a[i], '')[Math.floor(rng() * 4)]; return a.join(''); },
    () => { const i = Math.floor(rng() * letters.length); const a = [...letters]; a.splice(i, 1); return a.join(''); },
  ];
  for (let k = 0; k < 24 && out.size < n; k++) { const m = tries[Math.floor(rng() * tries.length)](); if (m !== en && m.length >= 2) out.add(m); }
  return [...out];
}

const place = (options, rightIndexOf, rng) => {
  const arr = shuffle(options, rng);
  return { options: arr, answer: arr.findIndex(rightIndexOf) };
};

/**
 * words: פריטי מילים מהתוכן. perLevel: כמה שאלות לכל מיומנות ורמה.
 * מחזיר שאלות לאוצר מילים (רמות 1–5), האזנה (1–3), קריאה (1) וכתיבה (1).
 */
export function generatePlacementQuestions({ words, rng = Math.random, perLevel = 6 }) {
  const all = words.filter(usable);
  const withImg = all.filter((w) => w.img);
  const out = [];
  let n = 0;
  const id = (p) => `gen-${p}-${n++}`;

  for (const level of [1, 2, 3, 4, 5]) {
    const atLevel = all.filter((w) => w.level === level);
    // אוצר מילים: רמה 1 עם תמונה ("מה זה?"), אחרת מילה ופירוש
    const vo = shuffle(level === 1 ? atLevel.filter((w) => w.img) : atLevel, rng).slice(0, perLevel);
    for (const w of vo) {
      if (level === 1) {
        const wrong = distractors(w, withImg, 2, rng);
        if (wrong.length < 2) continue;
        const { options, answer } = place([w.en, ...wrong.map((x) => x.en)], (o) => o === w.en, rng);
        out.push({ id: id('vo'), skill: 'vocabulary', level, ask: 'מה זה?', image: imgId(w), options, answer });
      } else {
        const wrong = distractors(w, all.filter((x) => x.pos === w.pos), 2, rng, (x) => x.he);
        if (wrong.length < 2) continue;
        const { options, answer } = place([w.he, ...wrong.map((x) => x.he)], (o) => o === w.he, rng);
        out.push({ id: id('vo'), skill: 'vocabulary', level, ask: 'מה פירוש המילה?', prompt: w.en, say: w.en, options, answer });
      }
    }
  }

  // האזנה: רמה 1 בתמונות, רמות 2–3 עם תרגום
  for (const w of shuffle(withImg.filter((x) => x.level === 1), rng).slice(0, perLevel)) {
    const wrong = distractors(w, withImg, 2, rng);
    if (wrong.length < 2) continue;
    const { options, answer } = place([{ img: imgId(w) }, ...wrong.map((x) => ({ img: imgId(x) }))], (o) => o.img === imgId(w), rng);
    out.push({ id: id('li'), skill: 'listening', level: 1, ask: 'מה שמעת?', say: w.en, options, answer });
  }
  for (const level of [2, 3]) {
    for (const w of shuffle(all.filter((x) => x.level === level), rng).slice(0, perLevel)) {
      const wrong = distractors(w, all.filter((x) => x.pos === w.pos), 2, rng, (x) => x.he);
      if (wrong.length < 2) continue;
      const { options, answer } = place([w.he, ...wrong.map((x) => x.he)], (o) => o === w.he, rng);
      out.push({ id: id('li'), skill: 'listening', level, ask: 'מה שמעת? בחר את התרגום', say: w.en, options, answer });
    }
  }

  // קריאה: קוראים מילה ובוחרים תמונה
  for (const w of shuffle(withImg.filter((x) => x.level === 1), rng).slice(0, perLevel)) {
    const wrong = distractors(w, withImg, 2, rng);
    if (wrong.length < 2) continue;
    const { options, answer } = place([{ img: imgId(w) }, ...wrong.map((x) => ({ img: imgId(x) }))], (o) => o.img === imgId(w), rng);
    out.push({ id: id('re'), skill: 'reading', level: 1, ask: 'קרא את המילה ובחר את התמונה', prompt: w.en, options, answer });
  }

  // כתיבה: איך כותבים את המילה
  for (const w of shuffle(withImg.filter((x) => x.level === 1 && x.en.length >= 3), rng).slice(0, perLevel)) {
    const bad = misspellings(w.en, rng);
    if (bad.length < 2) continue;
    const { options, answer } = place([w.en, ...bad], (o) => o === w.en, rng);
    out.push({ id: id('wr'), skill: 'writing', level: 1, ask: 'איך כותבים את המילה?', image: imgId(w), options, answer });
  }
  return out;
}
