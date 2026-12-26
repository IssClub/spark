-- 003: חשבונות ילדים (כניסה לפרופיל דרך קישור הזמנה, בהרשאה צרה).
-- מריץ אלון ידנית ב-SQL Editor, פעם אחת, אחרי 001 ו-002. לפני כן: Authentication → Sign In / Providers → "Allow anonymous sign-ins".
--
-- העיקרון: ילד מתחבר עם חשבון אנונימי משלו, שמקושר לפרופיל אחד. הוא רואה ויכול לכתוב רק את הנתונים של הפרופיל שלו,
-- וקורא את הצ'אט המשפחתי (to_profile_id ריק) ושיחות פרטיות שהוא צד להן. הוא לא רואה התקדמות של אחרים, לא קודי PIN,
-- ולא יכול ליצור או למחוק פרופילים. ההורים והמנהל לא משתנים.
begin;

-- 1. תפקיד 'child' בחברי משפחה
alter table public.family_members drop constraint if exists family_members_role_check;
alter table public.family_members add constraint family_members_role_check check (role in ('admin', 'parent', 'child'));

-- 2. is_family_member מתייחס להורים בלבד: כל המדיניות הקיימת (הרשאה לכל המשפחה) לא חלה על ילדים
create or replace function public.is_family_member(p_family_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.family_members fm
    where fm.family_id = p_family_id
      and fm.user_id = (select auth.uid())
      and fm.role in ('admin', 'parent')
  );
$$;

-- 3. עוזרים לילדים
create or replace function public.is_child_in_family(p_family_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.family_members fm
    where fm.family_id = p_family_id
      and fm.user_id = (select auth.uid())
      and fm.role = 'child'
  );
$$;

-- הפרופיל של הילד המחובר (null אם אינו ילד)
create or replace function public.my_profile_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.profiles p
  join public.family_members fm on fm.user_id = p.linked_user_id and fm.family_id = p.family_id and fm.role = 'child'
  where p.linked_user_id = (select auth.uid())
  limit 1;
$$;

revoke execute on function public.is_child_in_family(uuid) from public, anon;
revoke execute on function public.my_profile_id() from public, anon;
grant execute on function public.is_child_in_family(uuid) to authenticated, service_role;
grant execute on function public.my_profile_id() to authenticated, service_role;

-- 4. הזמנות: אין גישה ישירה, רק דרך הפונקציות
create table public.profile_invites (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families(id) on delete cascade,
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  token_hash  text not null unique,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users(id) on delete set null
);
create index profile_invites_profile_idx on public.profile_invites (profile_id);
alter table public.profile_invites enable row level security;
revoke all on public.profile_invites from anon, authenticated;
grant all on public.profile_invites to service_role;

-- 5. יצירת קישור הזמנה (מנהל בלבד). מחזיר את הקוד פעם אחת; במסד נשמר רק גיבוב שלו. תקף 7 ימים, חד-פעמי.
create or replace function public.create_child_invite(p_profile_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_family uuid;
  v_kind   text;
  v_token  text;
begin
  select p.family_id, p.kind into v_family, v_kind from public.profiles p where p.id = p_profile_id and not p.archived;
  if v_family is null or not public.is_family_admin(v_family) then
    raise exception 'not allowed';
  end if;
  if v_kind <> 'learner' then
    raise exception 'invites are for learner profiles only';
  end if;

  delete from public.profile_invites where profile_id = p_profile_id and redeemed_at is null;
  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  insert into public.profile_invites (family_id, profile_id, token_hash, created_by, expires_at)
  values (v_family, p_profile_id, encode(extensions.digest(v_token, 'sha256'), 'hex'), (select auth.uid()), now() + interval '7 days');
  return v_token;
end;
$$;

-- 6. מימוש הקישור (על ידי חשבון אנונימי חדש של הילד): מקשר אותו לפרופיל כ-child. מנתק מכשיר קודם של אותו פרופיל.
create or replace function public.redeem_child_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := (select auth.uid());
  v_inv    public.profile_invites%rowtype;
  v_old    uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if exists (select 1 from public.family_members where user_id = v_uid) then
    raise exception 'user already belongs to a family';
  end if;

  select * into v_inv from public.profile_invites
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and redeemed_at is null and expires_at > now()
  for update;
  if not found then
    raise exception 'invalid or expired invite';
  end if;

  select linked_user_id into v_old from public.profiles where id = v_inv.profile_id;
  if v_old is not null then
    delete from public.family_members where user_id = v_old and role = 'child';
    update public.profiles set linked_user_id = null where id = v_inv.profile_id;
  end if;

  -- קודם הקישור לפרופיל ורק אחר כך החברות כ-child (אחרת הטריגר שמגן על פרופילים יחסום את הקישור)
  update public.profiles set linked_user_id = v_uid where id = v_inv.profile_id;
  insert into public.family_members (family_id, user_id, role) values (v_inv.family_id, v_uid, 'child');
  update public.profile_invites set redeemed_at = now(), redeemed_by = v_uid where id = v_inv.id;

  return jsonb_build_object('family_id', v_inv.family_id, 'profile_id', v_inv.profile_id);
end;
$$;

-- 7. ניתוק המכשיר של ילד (מנהל בלבד)
create or replace function public.revoke_child_access(p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_family uuid;
  v_user   uuid;
begin
  select p.family_id, p.linked_user_id into v_family, v_user from public.profiles p where p.id = p_profile_id;
  if v_family is null or not public.is_family_admin(v_family) then
    raise exception 'not allowed';
  end if;
  if v_user is not null then
    delete from public.family_members where user_id = v_user and role = 'child';
    update public.profiles set linked_user_id = null where id = p_profile_id and linked_user_id = v_user;
  end if;
  delete from public.profile_invites where profile_id = p_profile_id and redeemed_at is null;
end;
$$;

-- 8. התקדמות המטרה המשפחתית: סכום תשובות נכונות לפי פרופיל, לכל המשפחה (להורים ולילדים; בלי חשיפת תוצאות בודדות)
create or replace function public.family_goal_progress(p_since timestamptz)
returns table (profile_id uuid, items_correct bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select ar.profile_id, coalesce(sum(ar.items_correct), 0)::bigint
  from public.activity_results ar
  where ar.family_id = public.my_family_id() and ar.created_at >= p_since
  group by ar.profile_id;
$$;

revoke execute on function public.create_child_invite(uuid) from public, anon;
revoke execute on function public.redeem_child_invite(text) from public, anon;
revoke execute on function public.revoke_child_access(uuid) from public, anon;
revoke execute on function public.family_goal_progress(timestamptz) from public, anon;
grant execute on function public.create_child_invite(uuid) to authenticated, service_role;
grant execute on function public.redeem_child_invite(text) to authenticated, service_role;
grant execute on function public.revoke_child_access(uuid) to authenticated, service_role;
grant execute on function public.family_goal_progress(timestamptz) to authenticated, service_role;

-- 9. מדיניות לילדים: רק הפרופיל שלהם, והצ'אט
create policy family_members_select_self on public.family_members
  for select to authenticated using (user_id = (select auth.uid()));
create policy families_select_child on public.families
  for select to authenticated using (public.is_child_in_family(id));
create policy profiles_select_child on public.profiles
  for select to authenticated using (public.is_child_in_family(family_id));
create policy profiles_update_child on public.profiles
  for update to authenticated using (id = (select public.my_profile_id())) with check (id = (select public.my_profile_id()));
create policy family_goals_select_child on public.family_goals
  for select to authenticated using (public.is_child_in_family(family_id));

do $$
declare
  t text;
begin
  foreach t in array array['skill_levels', 'item_progress', 'sessions', 'activity_results', 'profile_badges']
  loop
    execute format('create policy %1$s_select_child on public.%1$I for select to authenticated using (profile_id = (select public.my_profile_id()))', t);
    execute format('create policy %1$s_insert_child on public.%1$I for insert to authenticated with check (profile_id = (select public.my_profile_id()) and family_id = (select public.my_family_id()))', t);
    execute format('create policy %1$s_update_child on public.%1$I for update to authenticated using (profile_id = (select public.my_profile_id())) with check (profile_id = (select public.my_profile_id()))', t);
  end loop;
end;
$$;

-- משימות שנשלחו אליו (סימון "ביצעתי"), אתגרים שהוא צד להם
create policy parent_tasks_select_child on public.parent_tasks
  for select to authenticated using (assigned_to_profile_id = (select public.my_profile_id()));
create policy parent_tasks_update_child on public.parent_tasks
  for update to authenticated using (assigned_to_profile_id = (select public.my_profile_id())) with check (assigned_to_profile_id = (select public.my_profile_id()));
create policy challenges_select_child on public.challenges
  for select to authenticated using ((select public.my_profile_id()) in (from_profile_id, to_profile_id));
create policy challenges_insert_child on public.challenges
  for insert to authenticated with check (from_profile_id = (select public.my_profile_id()) and family_id = (select public.my_family_id()));
create policy challenges_update_child on public.challenges
  for update to authenticated using ((select public.my_profile_id()) in (from_profile_id, to_profile_id)) with check ((select public.my_profile_id()) in (from_profile_id, to_profile_id));

-- צ'אט: משפחתי (to_profile_id ריק) ושיחות פרטיות שהוא צד להן. שליחה רק בשם עצמו. בלי מחיקה.
create policy messages_select_child on public.messages
  for select to authenticated using (
    public.is_child_in_family(family_id)
    and (to_profile_id is null or to_profile_id = (select public.my_profile_id()) or from_profile_id = (select public.my_profile_id())));
create policy messages_insert_child on public.messages
  for insert to authenticated with check (from_profile_id = (select public.my_profile_id()) and family_id = (select public.my_family_id()));

-- 10. ילד יכול לשנות בפרופיל שלו רק אווטאר, XP, רצף ומבחן מיקום (לא שם, גיל, סוג או קישור)
create or replace function public.guard_child_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_child_in_family(old.family_id) and (
       new.id is distinct from old.id or new.family_id is distinct from old.family_id
    or new.display_name is distinct from old.display_name or new.birth_year is distinct from old.birth_year
    or new.kind is distinct from old.kind or new.linked_user_id is distinct from old.linked_user_id
    or new.archived is distinct from old.archived) then
    raise exception 'children can only update avatar, xp, streaks and placement';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_child before update on public.profiles
  for each row execute function public.guard_child_profile_update();
revoke execute on function public.guard_child_profile_update() from public, anon, authenticated;

commit;
