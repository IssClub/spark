-- בדיקות הרשאות לחשבונות ילדים (003). רץ מקומית וב-CI על PostgreSQL עם תחליף Supabase (00_stub.sql).
\set ON_ERROR_STOP on
\set parent '00000000-0000-0000-0000-0000000000a1'
\set child1 '00000000-0000-0000-0000-0000000000c1'
\set child2 '00000000-0000-0000-0000-0000000000c2'
\set stranger '00000000-0000-0000-0000-0000000000d1'
\set otherparent '00000000-0000-0000-0000-0000000000b1'

create schema t;
grant usage on schema t to authenticated;
create function t.cnt(q text) returns bigint language plpgsql as $$ declare n bigint; begin execute q into n; return n; end $$;
create function t.fails(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return true; end $$;
create function t.must(cond boolean, msg text) returns void language plpgsql as $$ begin if cond is not true then raise exception 'נכשל: %', msg; end if; end $$;
grant execute on all functions in schema t to authenticated;

insert into auth.users (id, email) values (:'parent', 'parent@example.com'), (:'child1', null), (:'child2', null), (:'stranger', null), (:'otherparent', 'other@example.com');

-- ===== הורה יוצר משפחה, שני ילדים והזמנות =====
select set_config('request.jwt.claim.sub', :'parent', false);
set role authenticated;
select public.create_family('בית כהן', 'אמא', 1985::smallint, '1111') as fam \gset
select public.create_profile('דני', 2016::smallint, 'c:fox', '2222') as kid1 \gset
select public.create_profile('נועה', 2014::smallint, 'c:panda', '3333') as kid2 \gset
select id as mom from public.profiles where kind = 'parent' and family_id = :'fam' \gset
select public.create_child_invite(:'kid1') as tok1 \gset
select public.create_child_invite(:'kid2') as tok2 \gset
-- הוראות להורה על פרופיל הורה: אסור
select t.must(t.fails(format('select public.create_child_invite(%L)', :'mom')), 'אי אפשר להזמין פרופיל הורה');
-- בהורה אחר יש משפחה אחרת
reset role;
select set_config('request.jwt.claim.sub', :'otherparent', false);
set role authenticated;
select public.create_family('בית לוי', 'אבא', 1980::smallint, '4444') as fam2 \gset
select id as dad from public.profiles where family_id = :'fam2' \gset
select t.must(t.fails(format('select public.create_child_invite(%L)', :'kid1')), 'הורה ממשפחה אחרת לא יוצר הזמנה לילד שלי');
reset role;

-- נתוני תרגול לשני הילדים (כאילו נשמרו קודם)
insert into public.item_progress (profile_id, family_id, item_id, skill) values (:'kid1', :'fam', 'word:a', 'vocabulary'), (:'kid2', :'fam', 'word:b', 'vocabulary');
insert into public.sessions (profile_id, family_id) values (:'kid1', :'fam'), (:'kid2', :'fam');
insert into public.messages (family_id, from_profile_id, to_profile_id, body) values
  (:'fam', :'mom', null, 'שלום לכולם'),
  (:'fam', :'mom', :'kid1', 'רק לדני'),
  (:'fam', :'mom', :'kid2', 'רק לנועה'),
  (:'fam', :'kid2', :'mom', 'נועה לאמא');

-- ===== מימוש הקישור =====
select set_config('request.jwt.claim.sub', :'stranger', false);
set role authenticated;
select t.must(t.fails($$select public.redeem_child_invite('not-a-token')$$), 'קוד שגוי נדחה');
select public.redeem_child_invite(:'tok1') as r1 \gset
reset role;
select set_config('request.jwt.claim.sub', :'child1', false);
set role authenticated;
select public.redeem_child_invite(:'tok2') as r2 \gset
reset role;
-- קוד חד-פעמי
select set_config('request.jwt.claim.sub', :'stranger', false);
set role authenticated;
select t.must(t.fails(format('select public.redeem_child_invite(%L)', :'tok1')), 'אי אפשר לממש קוד פעמיים');
reset role;
select count(*) = 0 as ok from public.family_members where user_id = :'child1' \gset
-- (child1 לא היה חבר לפני המימוש, ועכשיו הוא ילד של נועה; stranger הוא ילד של דני)
select user_id as kid1_uid from public.family_members where role = 'child' and user_id = :'stranger' \gset
select t.must(:'kid1_uid' = :'stranger', 'stranger קושר לדני');

-- ===== מה הילד של דני (stranger) רואה =====
select set_config('request.jwt.claim.sub', :'stranger', false);
set role authenticated;
select t.must(public.my_profile_id() = :'kid1', 'הפרופיל שלי הוא של דני');
select t.must(t.cnt('select count(*) from public.profiles') = 3, 'רואה את שמות כל הפרופילים במשפחה (3), ולא של משפחה אחרת');
select t.must(t.cnt('select count(*) from public.item_progress') = 1, 'רואה רק התקדמות שלו');
select t.must(t.cnt('select count(*) from public.sessions') = 1, 'רואה רק סשנים שלו');
select t.must(t.cnt('select count(*) from public.skill_levels') = 6, 'רואה רק רמות שלו');
select t.must(t.cnt('select count(*) from public.messages where body = ''שלום לכולם''') = 1, 'צ''אט משפחתי: רואה');
select t.must(t.cnt('select count(*) from public.messages where body = ''רק לדני''') = 1, 'שיחה פרטית אליו: רואה');
select t.must(t.cnt('select count(*) from public.messages where body in (''רק לנועה'', ''נועה לאמא'')') = 0, 'שיחות פרטיות של אחרים: לא רואה');
select t.must(t.cnt('select count(*) from public.families') = 1, 'רואה את המשפחה שלו בלבד');
select t.must(t.cnt('select count(*) from public.family_members') = 1, 'רואה רק את החברות של עצמו');
select t.must(t.fails('select count(*) from public.profile_invites'), 'אין גישה להזמנות');
select t.must(t.fails('select count(*) from public.profile_pins'), 'אין גישה לקודי PIN');

-- כתיבה: רק על עצמו
select t.must(not t.fails(format('insert into public.item_progress (profile_id, family_id, item_id, skill) values (%L, %L, ''word:c'', ''vocabulary'')', :'kid1', :'fam')), 'כותב התקדמות לעצמו');
select t.must(t.fails(format('insert into public.item_progress (profile_id, family_id, item_id, skill) values (%L, %L, ''word:x'', ''vocabulary'')', :'kid2', :'fam')), 'לא כותב התקדמות לאחר');
select t.must(t.cnt(format('with u as (update public.item_progress set reps = 5 where profile_id = %L returning 1) select count(*) from u', :'kid2')) = 0, 'לא מעדכן התקדמות של אחר');
select t.must(t.cnt(format('with d as (delete from public.item_progress where profile_id = %L returning 1) select count(*) from d', :'kid1')) = 0, 'אין מחיקה');
select t.must(not t.fails(format('insert into public.sessions (profile_id, family_id) values (%L, %L)', :'kid1', :'fam')), 'סשן לעצמו');
select t.must(not t.fails(format('insert into public.messages (family_id, from_profile_id, to_profile_id, body) values (%L, %L, null, ''היי'')', :'fam', :'kid1')), 'שולח בצ''אט בשם עצמו');
select t.must(t.fails(format('insert into public.messages (family_id, from_profile_id, to_profile_id, body) values (%L, %L, null, ''מתחזה'')', :'fam', :'kid2')), 'לא שולח בשם אחר');
select t.must(t.cnt('with d as (delete from public.messages returning 1) select count(*) from d') = 0, 'לא מוחק הודעות');
-- פרופיל: אווטאר ו-XP כן, שם וסוג לא
select t.must(t.cnt(format('with u as (update public.profiles set avatar = ''c:lion'', xp = 50 where id = %L returning 1) select count(*) from u', :'kid1')) = 1, 'מעדכן אווטאר ו-XP');
select t.must(t.fails(format('update public.profiles set display_name = ''אחר'' where id = %L', :'kid1')), 'לא משנה שם');
select t.must(t.fails(format('update public.profiles set kind = ''parent'' where id = %L', :'kid1')), 'לא משנה סוג');
select t.must(t.cnt(format('with u as (update public.profiles set xp = 999 where id = %L returning 1) select count(*) from u', :'kid2')) = 0, 'לא מעדכן פרופיל של אחר');
-- פעולות הורה: אסורות
select t.must(t.fails($$select public.create_profile('חדש', 2015::smallint, 'c:fox', '5555')$$), 'לא יוצר פרופיל');
select t.must(t.fails($$select public.create_family('חדשה', 'x', 2010::smallint, '5555')$$), 'לא יוצר משפחה חדשה');
select t.must(public.verify_profile_pin(:'mom', '1111') = false, 'לא מנחש PIN של הורה');
select t.must(t.fails(format('select public.create_child_invite(%L)', :'kid1')), 'לא יוצר הזמנות');
select t.must(t.fails(format('select public.revoke_child_access(%L)', :'kid2')), 'לא מנתק אחרים');
select t.must(t.fails('select public.admin_usage_overview()'), 'אין דשבורד');
-- התקדמות משפחתית: סכומים בלבד
select t.must(t.cnt('select count(*) from public.family_goal_progress(now() - interval ''7 days'')') >= 0, 'המטרה המשפחתית זמינה');
reset role;

-- ===== ההורה עדיין רואה הכול =====
select set_config('request.jwt.claim.sub', :'parent', false);
set role authenticated;
select t.must(t.cnt('select count(*) from public.profiles') = 3, 'הורה רואה את שלושת הפרופילים');
select t.must(t.cnt('select count(*) from public.item_progress') >= 2, 'הורה רואה התקדמות של כולם');
select t.must(t.cnt('select count(*) from public.messages') >= 4, 'הורה רואה את כל ההודעות');
select t.must(public.verify_profile_pin(:'kid1', '2222') = true, 'הורה מאמת PIN');
select t.must(t.cnt('select count(*) from public.family_members') = 3, 'הורה רואה את חברי המשפחה (הוא + שני ילדים)');
reset role;

-- ===== מכשיר חדש לילד: הקישור החדש מנתק את הישן =====
select set_config('request.jwt.claim.sub', :'parent', false);
set role authenticated;
select public.create_child_invite(:'kid1') as tok1b \gset
reset role;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e1');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
set role authenticated;
select public.redeem_child_invite(:'tok1b');
select t.must(public.my_profile_id() = :'kid1', 'המכשיר החדש מקושר לדני');
reset role;
select set_config('request.jwt.claim.sub', :'stranger', false);
set role authenticated;
select t.must(public.my_profile_id() is null, 'המכשיר הישן כבר לא מקושר');
select t.must(t.cnt('select count(*) from public.item_progress') = 0, 'ולא רואה כלום');
reset role;

-- ===== ניתוק ידני =====
select set_config('request.jwt.claim.sub', :'parent', false);
set role authenticated;
select public.revoke_child_access(:'kid1');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
set role authenticated;
select t.must(public.my_profile_id() is null, 'אחרי ניתוק הילד לא מקושר');
select t.must(t.cnt('select count(*) from public.profiles') = 0, 'ואין לו גישה לנתוני המשפחה');
reset role;

-- ===== הורה ממשפחה אחרת לא רואה כלום מהמשפחה הזאת =====
select set_config('request.jwt.claim.sub', :'otherparent', false);
set role authenticated;
select t.must(t.cnt('select count(*) from public.profiles') = 1, 'הורה אחר רואה רק את הפרופיל שלו');
select t.must(t.cnt('select count(*) from public.item_progress') = 0, 'ולא התקדמות של משפחה אחרת');
reset role;

-- ===== הזמנה שפג תוקפה =====
select set_config('request.jwt.claim.sub', :'parent', false);
set role authenticated;
select public.create_child_invite(:'kid2') as tok2b \gset
reset role;
update public.profile_invites set expires_at = now() - interval '1 minute' where redeemed_at is null;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000e2');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e2', false);
set role authenticated;
select t.must(t.fails(format('select public.redeem_child_invite(%L)', :'tok2b')), 'הזמנה שפג תוקפה נדחית');
reset role;
\echo 'OK: כל בדיקות ההרשאות עברו'
