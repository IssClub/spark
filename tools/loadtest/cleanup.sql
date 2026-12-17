-- מחיקת נתוני בדיקת העומס. מריצים ידנית ב-SQL Editor של Supabase אחרי הבדיקה.
-- מוחק רק משפחות ששמן מתחיל ב-LOADTEST- וחשבונות שהאימייל שלהם loadtest+...@example.com. שאר הנתונים לא נוגעים.
delete from public.families where name like 'LOADTEST-%';        -- מוחק גם פרופילים, סשנים, תוצאות והודעות (cascade)
delete from auth.users   where email like 'loadtest+%@example.com';
