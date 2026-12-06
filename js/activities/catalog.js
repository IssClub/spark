// catalog.js — רשימת הפעילויות הזמינות (מטא-דאטה בלבד, בלי קוד ציור).
// המנוע בוחר פעילות לפי הרשימה הזו. כדי להוסיף פעילות חדשה: קובץ פעילות + שורה כאן.
//   kinds:    סוגי התוכן שהפעילות יודעת לתרגל
//   minLevel / maxLevel: טווח רמת המיומנות המתאים (maxLevel לא כולל)
//   weight:   כמה היא נבחרת יחסית לאחרות
//   module:   הקובץ שמכיל את הפעילות (נטען רק כשצריך)
export const ACTIVITIES = [
  { id: 'letter-sound', name: 'Letter Sound', kinds: ['letter'], minLevel: 1, maxLevel: 2, weight: 1, module: './letter-sound.js' },
  { id: 'listen-pick', name: 'Listen & Pick', kinds: ['word'], minLevel: 1, maxLevel: 3, weight: 1, module: './listen-pick.js' },
  { id: 'word-match', name: 'Word Match', kinds: ['word'], minLevel: 1, maxLevel: 6, weight: 1, module: './word-match.js' },
  { id: 'spell-it', name: 'Spell It', kinds: ['word'], minLevel: 1.5, maxLevel: 6, weight: 1, module: './spell-it.js' },
];
