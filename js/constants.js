// constants.js — ערכים משותפים.
export const SKILLS = ['phonics', 'vocabulary', 'grammar', 'reading', 'listening', 'writing'];
export const SKILL_LABELS = {
  phonics: 'אותיות וצלילים',
  vocabulary: 'אוצר מילים',
  grammar: 'דקדוק',
  reading: 'קריאה',
  listening: 'האזנה',
  writing: 'כתיבה',
};
/** כל כמה XP עולים דרגה. */
export const XP_PER_RANK = 500;

/** חלקי דיבר, כפי שמוצגים לילד. */
export const POS_LABELS = {
  noun: 'שם עצם', verb: 'פועל', adjective: 'שם תואר', adverb: 'תואר הפועל',
  preposition: 'מילת יחס', pronoun: 'כינוי גוף', number: 'מספר', conjunction: 'מילת קישור', question: 'מילת שאלה',
};

/** תווית מספר לתצוגה: 7 או 7th (למספרים סודרים). */
export function numberLabel(item) {
  if (item.value === undefined) return '';
  if (!item.ordinal) return String(item.value);
  const n = item.value;
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
  return `${n}${suffix}`;
}

/** שם קצר של פריט לתצוגה בסיכום ("מחר נחזור על..."). */
export function itemLabel(it) {
  switch (it.kind) {
    case 'letter': return it.upper;
    case 'opposite': return `${it.a} / ${it.b}`;
    case 'verbform': case 'degree': return it.base;
    case 'grammar': case 'passage': case 'scene': return it.title;
    default: return it.en;
  }
}
