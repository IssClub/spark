-- 002: דשבורד מנהל ראשי (שימוש בכל המשפחות). מריצים ידנית ב-SQL Editor של Supabase, פעם אחת.
-- הנתונים מחושבים בפונקציות security definer שמחזירות סיכומים בלבד (בלי תוכן הודעות ובלי תוצאות),
-- ורק למי שרשום ב-platform_admins. אימייל ההורים מוצג מוסתר.

-- 1. טבלת מנהלים ראשיים: אין מדיניות בכוונה = אין גישה ישירה, רק דרך הפונקציות
create table if not exists public.platform_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from anon, authenticated;
grant all on public.platform_admins to service_role;

-- 2. האם המשתמש המחובר הוא מנהל ראשי
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_platform_admin() from public, anon;
grant execute on function public.is_platform_admin() to authenticated;

-- 3. סיכום שימוש לכל המשפחות
create or replace function public.admin_usage_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'not platform admin';
  end if;

  select jsonb_build_object(
    'generated_at', now(),
    'totals', jsonb_build_object(
      'families',   (select count(*) from public.families),
      'profiles',   (select count(*) from public.profiles where not archived),
      'learners',   (select count(*) from public.profiles where not archived and kind = 'learner'),
      'parents',    (select count(*) from public.profiles where not archived and kind = 'parent'),
      'sessions',   (select count(*) from public.sessions)
    ),
    'active', jsonb_build_object(
      'd1',  (select count(distinct profile_id) from public.sessions where started_at >= now() - interval '1 day'),
      'd7',  (select count(distinct profile_id) from public.sessions where started_at >= now() - interval '7 days'),
      'd30', (select count(distinct profile_id) from public.sessions where started_at >= now() - interval '30 days')
    ),
    'signups_by_week', coalesce((
      select jsonb_agg(jsonb_build_object('week', w, 'families', c) order by w)
      from (
        select date_trunc('week', created_at)::date as w, count(*) as c
        from public.families
        where created_at >= now() - interval '8 weeks'
        group by 1
      ) s
    ), '[]'::jsonb),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object('day', d::date,
        'active', (select count(distinct s.profile_id) from public.sessions s where s.started_at::date = d::date),
        'sessions', (select count(*) from public.sessions s where s.started_at::date = d::date)) order by d)
      from generate_series(current_date - 13, current_date, interval '1 day') d
    ), '[]'::jsonb),
    'families', coalesce((
      select jsonb_agg(row_to_json(f) order by f.last_practice desc nulls last, f.created_at desc)
      from (
        select
          fam.name,
          fam.created_at,
          (select count(*) from public.profiles p where p.family_id = fam.id and not p.archived) as profiles,
          (select max(u.last_sign_in_at)
             from public.family_members m join auth.users u on u.id = m.user_id
            where m.family_id = fam.id) as last_sign_in,
          (select max(s.started_at) from public.sessions s where s.family_id = fam.id) as last_practice,
          (select count(*) from public.sessions s where s.family_id = fam.id and s.started_at >= now() - interval '7 days') as sessions_7d,
          (select coalesce(round(sum(least(30, greatest(0, extract(epoch from (s.ended_at - s.started_at)) / 60)))), 0)
             from public.sessions s
            where s.family_id = fam.id and s.started_at >= now() - interval '7 days' and s.ended_at is not null) as minutes_7d,
          (select left(u.email, 1) || '***@' || split_part(u.email, '@', 2)
             from public.family_members m join auth.users u on u.id = m.user_id
            where m.family_id = fam.id and m.role = 'admin' limit 1) as admin_email
        from public.families fam
        order by fam.created_at desc
        limit 200
      ) f
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;
revoke execute on function public.admin_usage_overview() from public, anon;
grant execute on function public.admin_usage_overview() to authenticated;

-- 4. רישום המנהל הראשי: מריצים בנפרד, עם האימייל שלך (לא נשמר בקוד הציבורי):
--   insert into public.platform_admins (user_id) select id from auth.users where email = '<האימייל שלך>';
