// catalog.js — רשימת הפעילויות הזמינות (מטא-דאטה בלבד, בלי קוד ציור).
// המנוע בוחר פעילות לפי הרשימה הזו. כדי להוסיף פעילות חדשה: קובץ פעילות + שורה כאן.
//   kinds:    סוגי התוכן שהפעילות יודעת לתרגל
//   minLevel / maxLevel: טווח רמת המיומנות המתאים (maxLevel לא כולל)
//   weight:   כמה היא נבחרת יחסית לאחרות
//   needs:    (לא חובה) פונקציה שמגדירה לאילו פריטים הפעילות מתאימה, למשל מספרים
//   game:     משחק מהיר. נבחר בעדיפות בשלב ה"אתגר" של הסשן
//   module:   הקובץ שמכיל את הפעילות (נטען רק כשצריך)
export const ACTIVITIES = [
  { id: 'letter-sound', name: 'Letter Sound', kinds: ['letter'], minLevel: 1, maxLevel: 2, weight: 1, module: './letter-sound.js' },
  { id: 'listen-pick', name: 'Listen & Pick', kinds: ['word'], minLevel: 1, maxLevel: 4, weight: 1, module: './listen-pick.js' },
  { id: 'word-match', name: 'Word Match', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 1, module: './word-match.js' },
  { id: 'spell-it', name: 'Spell It', kinds: ['word'], minLevel: 1.5, maxLevel: 6, weight: 1, module: './spell-it.js' },
  { id: 'number-match', name: 'Number Match', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 3, needs: (it) => it.value !== undefined, module: './number-match.js' },
  { id: 'tap-name', name: 'Tap & Name', kinds: ['scene'], minLevel: 1, maxLevel: 6, weight: 1, module: './tap-name.js' },
  { id: 'color-lab', name: 'Color Lab', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 3, needs: (it) => it.topic === 'colors', module: './color-lab.js' },
  { id: 'memory', name: 'Memory', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 1, game: true, module: './memory.js' },
  { id: 'speed-round', name: 'Speed Round', kinds: ['word'], minLevel: 1.5, maxLevel: 6, weight: 1, game: true, module: './speed-round.js' },
  { id: 'word-rain', name: 'Word Rain', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 1, game: true, module: './word-rain.js' },
  { id: 'sentence-builder', name: 'Sentence Builder', kinds: ['sentence'], minLevel: 1, maxLevel: 6, weight: 1, module: './sentence-builder.js' },
  { id: 'fix-mistake', name: 'Fix the Mistake', kinds: ['mistake'], minLevel: 1, maxLevel: 6, weight: 1, module: './fix-mistake.js' },
  { id: 'verb-forms', name: 'Verb Forms', kinds: ['verbform'], minLevel: 1, maxLevel: 6, weight: 1, module: './verb-forms.js' },
  { id: 'opposites', name: 'Opposites', kinds: ['opposite'], minLevel: 1, maxLevel: 6, weight: 1, module: './opposites.js' },
  { id: 'degree-forms', name: 'Comparing', kinds: ['degree'], minLevel: 1, maxLevel: 6, weight: 1, module: './degree-forms.js' },
  { id: 'grammar-practice', name: 'Grammar', kinds: ['grammar'], minLevel: 1, maxLevel: 6, weight: 1, module: './grammar-practice.js' },
  { id: 'read-answer', name: 'Read & Answer', kinds: ['passage'], minLevel: 1, maxLevel: 6, weight: 1, module: './read-answer.js' },
];

// סוגי תוכן: האם יש כרטיס לימוד לפני התרגול, וכמה פריטים חדשים בסשן.
// challenge:false = לא נכנס לאתגר המעורב (ארוך מדי).
export const KINDS = {
  letter:   { learn: true,  challenge: true },
  word:     { learn: true,  challenge: true },
  sentence: { learn: true,  challenge: true },
  mistake:  { learn: false, challenge: true },
  grammar:  { learn: true,  challenge: false },
  verbform: { learn: true,  challenge: true },
  opposite: { learn: true,  challenge: true },
  scene:    { learn: false, challenge: false },
  degree:   { learn: true,  challenge: true },
  passage:  { learn: false, challenge: false },
};
