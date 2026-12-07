# CLAUDE.md — הנחיות עבודה לפרויקט Spark

## על הפרויקט
Spark היא PWA משפחתית ללימוד אנגלית לגילאי 8+, עם התאמה אישית מתמדת, משחקונים ותקשורת בין בני המשפחה.
- **אפיון מלא**: `SPEC.md` — לקרוא לפני כל עבודה.
- **עיצוב**: `DESIGN.md` + הסימולציה ב-`design-reference/`.
- **מסד נתונים**: `supabase/001_schema.sql` — **כבר הורץ** בפרויקט Supabase. לא להריץ שוב.

## איך אלון עובד (חובה)
- **לענות בעברית.**
- **אישור לפני פעולה**: לפני כל שינוי קוד, הרצה, commit או פעולה בתשתית — להסביר מה מתכננים ולמה, ולחכות לאישור מפורש.
- **שאלה היא לא בקשה לבצע.** "איך X עובד?" = להסביר, לא להתחיל לכתוב.
- **אפיון לפני קוד**: ליישר קו על התוכנית לפני שכותבים.
- **עריכות כירורגיות**: לשנות רק את מה שנדרש, לא לשכתב קבצים שלמים. אם משהו נשבר — להציע חזרה לאחור.
- **הדרכת תשתית צעד אחר צעד**: צעד אחד בכל הודעה, ולחכות ל"בוצע".
- **איכות**: קוד ברמת מפתח בכיר, מינימום באגים מההתחלה.
- אלון לא מפתח מקצועי: להסביר בשפה פשוטה.
- **מספר גרסה לפי מספר ה-PR**: ב-`js/version.js`, לדוגמה PR #17 = `1.17`. מעדכנים בכל PR (המספר הבא = ה-PR האחרון + 1).
- לעדכן את `SPEC.md` (טבלת השלבים וההחלטות) בסוף כל שלב.

## סטאק
| רכיב | בחירה |
|---|---|
| אפליקציה | PWA: HTML + CSS + JavaScript (ES modules), **בלי שלב בנייה** |
| אחסון | GitHub Pages — ריפו `IssClub/spark` (ציבורי) |
| מסד נתונים + התחברות | Supabase (`@supabase/supabase-js` מ-CDN) |
| חזרה מרווחת | `ts-fsrs` (MIT) מ-CDN |
| הקראה | Web Speech API |
| תיקון כתיבה (שלב 3) | LanguageTool API ציבורי |
| תוכן | קבצי JSON ב-`content/` שנוצרים מראש |

**עלות שוטפת: 0.** לא להוסיף שירות בתשלום בלי אישור.

## Supabase
- Project URL: `https://cxcnppzggzhtcpgnxank.supabase.co`
- Publishable key: `sb_publishable_XUhITNOkZsHxow9AUWcnqA_KNdK8Rgn` (ציבורי מטבעו, מוגן ב-RLS — מותר בקוד)
- ⚠️ **ה-Secret / service_role key לעולם לא בקוד, לא בריפו, לא בצ'אט.**
- הרשמה מבחוץ **כבויה**. משתמש מנהל (אלון) נוצר ידנית.
- הרשאות אוטומטיות לטבלאות חדשות: **כבוי**. RLS אוטומטי: **פעיל**.

### כלל חובה לכל טבלה או מיגרציה חדשה
מ-30.10.2026 Supabase לא נותן אוטומטית גישת Data API לטבלאות חדשות. **כל סקריפט SQL** שיוצר טבלה חייב לכלול באותו סקריפט:
1. `alter table ... enable row level security;` + מדיניות (policies) מתאימות.
2. `revoke all ... from anon, authenticated;` ואז `grant` מפורש רק למה שנדרש (`authenticated`), ו-`grant all ... to service_role`.
3. פונקציות: `security definer` + `set search_path = ''`, `revoke execute ... from public, anon`, `grant execute ... to authenticated`.
מיגרציות חדשות: `supabase/002_*.sql`, `003_*.sql` וכו'. אלון מריץ אותן ידנית ב-SQL Editor.

### מודל הכניסה
- הורה מתחבר עם אימייל+סיסמה פעם אחת בכל מכשיר.
- בכניסה ראשונה (אין משפחה): `rpc('create_family', {p_family_name, p_display_name, p_birth_year, p_pin})`.
- מסך פתיחה: בחירת פרופיל → `rpc('verify_profile_pin', {p_profile_id, p_pin})`.
- הוספת לומד (מנהל בלבד): `rpc('create_profile', {p_display_name, p_birth_year, p_avatar, p_pin})`.
- הפרופיל הפעיל נשמר ב-`localStorage` במכשיר. כל שורה בטבלאות כוללת `family_id` + `profile_id`.

## מבנה תיקיות מתוכנן
```
index.html
manifest.webmanifest
sw.js
css/app.css
js/            (app.js, supabase.js, auth.js, engine.js, session.js, games/*.js, ui.js)
content/       (letters.json, words-l1.json, words-l2.json, ...)
icons/
supabase/      (מיגרציות SQL)
design-reference/
SPEC.md  DESIGN.md  CLAUDE.md
```

## הצעד הבא
שלב 1, סבב א' (ראו `SPEC.md` §13): כניסה, פרופילים ו-PIN, מסך בית, מנוע הסשן, ושני משחקים לכל רמה.
לפני שמתחילים: להציג לאלון תוכנית קבצים ולקבל אישור.
