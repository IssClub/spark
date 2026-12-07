// catalog.js — רשימת הפעילויות הזמינות (מטא-דאטה בלבד, בלי קוד ציור).
// המנוע בוחר פעילות לפי הרשימה הזו. כדי להוסיף פעילות חדשה: קובץ פעילות + שורה כאן.
//   kinds:    סוגי התוכן שהפעילות יודעת לתרגל
//   minLevel / maxLevel: טווח רמת המיומנות המתאים (maxLevel לא כולל)
//   weight:   כמה היא נבחרת יחסית לאחרות
//   needs:    (לא חובה) פונקציה שמגדירה לאילו פריטים הפעילות מתאימה, למשל מספרים
//   he / icon / bonus: שם בעברית, איור (content/img) וכמה פריטים כשהילד בוחר את המשחק בסוף התרגול
//   game:     משחק מהיר. נבחר בעדיפות בשלב ה"אתגר" של הסשן
//   module:   הקובץ שמכיל את הפעילות (נטען רק כשצריך)
export const ACTIVITIES = [
  { id: 'letter-sound', name: 'Letter Sound', kinds: ['letter'], minLevel: 1, maxLevel: 2, weight: 1, module: './letter-sound.js', he: 'אותיות וצלילים', icon: 'book', bonus: 4 },
  { id: 'listen-pick', name: 'Listen & Pick', kinds: ['word'], minLevel: 1, maxLevel: 4, weight: 1, module: './listen-pick.js', he: 'שומעים ובוחרים', icon: 'radio', bonus: 6 },
  { id: 'word-match', name: 'Word Match', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 1, module: './word-match.js', he: 'התאמת מילים', icon: 'camera', bonus: 6 },
  { id: 'spell-it', name: 'Spell It', kinds: ['word'], minLevel: 1.5, maxLevel: 6, weight: 1, module: './spell-it.js', he: 'איות', icon: 'pencil', bonus: 5 },
  { id: 'number-match', name: 'Number Match', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 3, needs: (it) => it.value !== undefined, module: './number-match.js', he: 'מספרים', icon: 'calendar', bonus: 6 },
  { id: 'tap-name', name: 'Tap & Name', kinds: ['scene'], minLevel: 1, maxLevel: 6, weight: 1, module: './tap-name.js', he: 'תמונה אינטראקטיבית', icon: 'magnifying_glass', bonus: 1 },
  { id: 'color-lab', name: 'Color Lab', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 3, needs: (it) => it.topic === 'colors', module: './color-lab.js', he: 'מעבדת צבעים', icon: 'rainbow', bonus: 6 },
  { id: 'memory', name: 'Memory', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 1, game: true, module: './memory.js', he: 'זיכרון: מצא זוגות', icon: 'puzzle', bonus: 6 },
  { id: 'speed-round', name: 'Speed Round', kinds: ['word'], minLevel: 1.5, maxLevel: 6, weight: 1, game: true, module: './speed-round.js', he: 'מירוץ מהירות', icon: 'rocket', bonus: 8 },
  { id: 'word-rain', name: 'Word Rain', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 1, game: true, module: './word-rain.js', he: 'גשם מילים', icon: 'rain', bonus: 5 },
  { id: 'sentence-builder', name: 'Sentence Builder', kinds: ['sentence'], minLevel: 1, maxLevel: 6, weight: 1, module: './sentence-builder.js', he: 'בניית משפט', icon: 'notebook', bonus: 4 },
  { id: 'fix-mistake', name: 'Fix the Mistake', kinds: ['mistake'], minLevel: 1, maxLevel: 6, weight: 1, module: './fix-mistake.js', he: 'איתור שגיאה', icon: 'hammer', bonus: 4 },
  { id: 'verb-forms', name: 'Verb Forms', kinds: ['verbform'], minLevel: 1, maxLevel: 6, weight: 1, module: './verb-forms.js', he: 'צורות פועל', icon: 'run', bonus: 5 },
  { id: 'opposites', name: 'Opposites', kinds: ['opposite'], minLevel: 1, maxLevel: 6, weight: 1, module: './opposites.js', he: 'הפכים', icon: 'yo_yo', bonus: 5 },
  { id: 'degree-forms', name: 'Comparing', kinds: ['degree'], minLevel: 1, maxLevel: 6, weight: 1, module: './degree-forms.js', he: 'יותר והכי', icon: 'trophy', bonus: 5 },
  { id: 'grammar-practice', name: 'Grammar', kinds: ['grammar'], minLevel: 1, maxLevel: 6, weight: 1, module: './grammar-practice.js', he: 'דקדוק', icon: 'school', bonus: 1 },
  { id: 'dialogue', name: 'Dialogue', kinds: ['dialogue'], minLevel: 1, maxLevel: 6, weight: 1, minItems: 1, module: './dialogue.js', he: 'תרגול שיחה', icon: 'chat-pair', bonus: 1 },
  { id: 'read-answer', name: 'Read & Answer', kinds: ['passage'], minLevel: 1, maxLevel: 6, weight: 1, module: './read-answer.js', he: 'קריאה והבנה', icon: 'newspaper', bonus: 1 },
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
