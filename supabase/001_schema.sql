-- =====================================================================
-- Spark — סכמת מסד נתונים, גרסה 1
-- ✅ הורץ בהצלחה בפרויקט Supabase "spark" ב-6.12.2026 — לא להריץ שוב.
-- הרצה: Supabase → SQL Editor → New query → להדביק את כל הקובץ → Run
-- להריץ פעם אחת בלבד (הרצה חוזרת תיכשל כי הטבלאות כבר קיימות).
--
-- עקרונות:
--   * כל טבלה: RLS פעיל + הרשאות (GRANT) מפורשות.
--   * anon (משתמש לא מחובר) לא מקבל גישה לשום דבר.
--   * הגישה לנתונים היא לפי משפחה: משתמש מחובר רואה רק את המשפחה שלו.
--   * קודי PIN נשמרים מוצפנים בטבלה נפרדת שאין אליה גישה ישירה מהאפליקציה.
-- =====================================================================

begin;

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- פונקציית עזר: עדכון אוטומטי של updated_at
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- משפחות וחברי משפחה (חשבונות הורים אמיתיים)
-- ---------------------------------------------------------------------
create table public.families (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 60),
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.family_members (
  family_id   uuid not null references public.families(id) on delete cascade,
  user_id     uuid not null unique references auth.users(id) on delete cascade,
  role        text not null check (role in ('admin', 'parent')),
  created_at  timestamptz not null default now(),
  primary key (family_id, user_id)
);

-- פונקציות עזר להרשאות (security definer כדי שלא ייווצר מעגל RLS)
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
  );
$$;

create or replace function public.is_family_admin(p_family_id uuid)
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
      and fm.role = 'admin'
  );
$$;

create or replace function public.my_family_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select fm.family_id from public.family_members fm
  where fm.user_id = (select auth.uid())
  limit 1;
$$;

-- ---------------------------------------------------------------------
-- פרופילים (הלומדים: ילדים, וגם הורים שלומדים)
-- ---------------------------------------------------------------------
create table public.profiles (
  id               uuid primary key default gen_random_uuid(),
  family_id        uuid not null references public.families(id) on delete cascade,
  display_name     text not null check (char_length(display_name) between 1 and 30),
  birth_year       smallint not null check (birth_year between 1900 and 2100),
  avatar           text not null default 'fox' check (char_length(avatar) between 1 and 30),
  kind             text not null default 'learner' check (kind in ('learner', 'parent')),
  linked_user_id   uuid unique references auth.users(id) on delete set null,
  xp               integer not null default 0 check (xp >= 0),
  current_streak   integer not null default 0 check (current_streak >= 0),
  best_streak      integer not null default 0 check (best_streak >= 0),
  streak_freezes   smallint not null default 1 check (streak_freezes between 0 and 3),
  last_active_date date,
  placement_done   boolean not null default false,
  archived         boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, family_id)
);
create index profiles_family_idx on public.profiles (family_id);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- קודי PIN מוצפנים — בלי גישה ישירה מהאפליקציה, רק דרך פונקציות
create table public.profile_pins (
  profile_id  uuid primary key references public.profiles(id) on delete cascade,
  pin_hash    text not null,
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- רמות לפי מיומנות (מנוע ההתאמה)
-- ---------------------------------------------------------------------
create table public.skill_levels (
  profile_id  uuid not null,
  family_id   uuid not null,
  skill       text not null check (skill in ('phonics','vocabulary','grammar','reading','listening','writing')),
  level       numeric(4,2) not null default 1.00 check (level >= 1.00 and level < 6.00),
  confidence  numeric(3,2) not null default 0.30 check (confidence between 0 and 1),
  updated_at  timestamptz not null default now(),
  primary key (profile_id, skill),
  foreign key (profile_id, family_id) references public.profiles(id, family_id) on delete cascade
);
create trigger skill_levels_updated_at before update on public.skill_levels
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- התקדמות לכל פריט (מילה/אות/תבנית) — שדות של ts-fsrs
-- ---------------------------------------------------------------------
create table public.item_progress (
  profile_id      uuid not null,
  family_id       uuid not null,
  item_id         text not null check (char_length(item_id) between 1 and 80),
  skill           text not null check (skill in ('phonics','vocabulary','grammar','reading','listening','writing')),
  due             timestamptz not null default now(),
  stability       double precision not null default 0,
  difficulty      double precision not null default 0,
  elapsed_days    integer not null default 0,
  scheduled_days  integer not null default 0,
  learning_steps  integer not null default 0,
  reps            integer not null default 0,
  lapses          integer not null default 0,
  state           smallint not null default 0 check (state between 0 and 3),
  last_review     timestamptz,
  updated_at      timestamptz not null default now(),
  primary key (profile_id, item_id),
  foreign key (profile_id, family_id) references public.profiles(id, family_id) on delete cascade
);
create index item_progress_due_idx on public.item_progress (profile_id, due);
create trigger item_progress_updated_at before update on public.item_progress
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- סשנים ותוצאות פעילויות
-- ---------------------------------------------------------------------
create table public.sessions (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null,
  family_id   uuid not null,
  started_at  timestamptz not null default now(),
  ended_at    timestamptz,
  xp_earned   integer not null default 0 check (xp_earned >= 0),
  summary     jsonb not null default '{}'::jsonb,
  unique (id, profile_id, family_id),
  foreign key (profile_id, family_id) references public.profiles(id, family_id) on delete cascade
);
create index sessions_profile_idx on public.sessions (profile_id, started_at desc);

create table public.activity_results (
  id               uuid primary key default gen_random_uuid(),
  session_id       uuid,
  profile_id       uuid not null,
  family_id        uuid not null,
  activity_type    text not null check (char_length(activity_type) between 1 and 40),
  skill            text not null check (skill in ('phonics','vocabulary','grammar','reading','listening','writing')),
  level_at_time    numeric(4,2),
  items_total      smallint not null check (items_total >= 0),
  items_correct    smallint not null check (items_correct >= 0),
  avg_response_ms  integer check (avg_response_ms >= 0),
  self_rating      text check (self_rating in ('easy','ok','hard')),
  details          jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now(),
  check (items_correct <= items_total),
  foreign key (profile_id, family_id) references public.profiles(id, family_id) on delete cascade,
  foreign key (session_id, profile_id, family_id) references public.sessions(id, profile_id, family_id) on delete cascade
);
create index activity_results_profile_idx on public.activity_results (profile_id, created_at desc);

create table public.profile_badges (
  profile_id  uuid not null,
  family_id   uuid not null,
  badge_id    text not null check (char_length(badge_id) between 1 and 40),
  earned_at   timestamptz not null default now(),
  primary key (profile_id, badge_id),
  foreign key (profile_id, family_id) references public.profiles(id, family_id) on delete cascade
);

-- ---------------------------------------------------------------------
-- שלב 3 (מוכן מראש): אתגרים, מטרה משפחתית, הודעות, משימות הורה
-- ---------------------------------------------------------------------
create table public.challenges (
  id               uuid primary key default gen_random_uuid(),
  family_id        uuid not null,
  from_profile_id  uuid not null,
  to_profile_id    uuid not null,
  item_ids         text[] not null check (cardinality(item_ids) between 1 and 30),
  status           text not null default 'pending' check (status in ('pending','completed','declined','expired')),
  from_score       smallint check (from_score >= 0),
  to_score         smallint check (to_score >= 0),
  created_at       timestamptz not null default now(),
  completed_at     timestamptz,
  expires_at       timestamptz not null default (now() + interval '3 days'),
  check (from_profile_id <> to_profile_id),
  foreign key (from_profile_id, family_id) references public.profiles(id, family_id) on delete cascade,
  foreign key (to_profile_id, family_id) references public.profiles(id, family_id) on delete cascade
);
create index challenges_to_idx on public.challenges (to_profile_id, status);

create table public.family_goals (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references public.families(id) on delete cascade,
  week_start  date not null,
  metric      text not null default 'correct_answers' check (metric in ('correct_answers','minutes','words_learned')),
  target      integer not null check (target > 0),
  created_at  timestamptz not null default now(),
  unique (family_id, week_start, metric)
);

create table public.messages (
  id               uuid primary key default gen_random_uuid(),
  family_id        uuid not null,
  from_profile_id  uuid not null,
  to_profile_id    uuid,  -- null = צ'אט משפחתי
  body             text not null check (char_length(body) between 1 and 500),
  correction       jsonb,
  created_at       timestamptz not null default now(),
  foreign key (from_profile_id, family_id) references public.profiles(id, family_id) on delete cascade,
  foreign key (to_profile_id, family_id) references public.profiles(id, family_id) on delete cascade
);
create index messages_family_idx on public.messages (family_id, created_at desc);

create table public.parent_tasks (
  id                      uuid primary key default gen_random_uuid(),
  family_id               uuid not null,
  created_by_profile_id   uuid not null,
  assigned_to_profile_id  uuid not null,
  title                   text not null check (char_length(title) between 1 and 100),
  item_ids                text[] not null default '{}',
  due_date                date,
  status                  text not null default 'open' check (status in ('open','done','cancelled')),
  created_at              timestamptz not null default now(),
  completed_at            timestamptz,
  foreign key (created_by_profile_id, family_id) references public.profiles(id, family_id) on delete cascade,
  foreign key (assigned_to_profile_id, family_id) references public.profiles(id, family_id) on delete cascade
);
create index parent_tasks_assigned_idx on public.parent_tasks (assigned_to_profile_id, status);

-- =====================================================================
-- RLS — הפעלה על כל הטבלאות
-- =====================================================================
alter table public.families         enable row level security;
alter table public.family_members   enable row level security;
alter table public.profiles         enable row level security;
alter table public.profile_pins     enable row level security;
alter table public.skill_levels     enable row level security;
alter table public.item_progress    enable row level security;
alter table public.sessions         enable row level security;
alter table public.activity_results enable row level security;
alter table public.profile_badges   enable row level security;
alter table public.challenges       enable row level security;
alter table public.family_goals     enable row level security;
alter table public.messages         enable row level security;
alter table public.parent_tasks     enable row level security;

-- families: חברי המשפחה רואים, רק מנהל מעדכן. יצירה רק דרך create_family.
create policy families_select on public.families
  for select to authenticated using (public.is_family_member(id));
create policy families_update on public.families
  for update to authenticated using (public.is_family_admin(id)) with check (public.is_family_admin(id));

-- family_members: קריאה בלבד לחברי המשפחה
create policy family_members_select on public.family_members
  for select to authenticated using (public.is_family_member(family_id));

-- profile_pins: אין מדיניות בכוונה = אין גישה ישירה.

-- טבלאות התוכן המשפחתי: חברי משפחה קוראים/מוסיפים/מעדכנים, מחיקה רק למנהל
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles','skill_levels','item_progress','sessions','activity_results',
    'profile_badges','challenges','family_goals','messages','parent_tasks'
  ]
  loop
    execute format(
      'create policy %1$s_select on public.%1$I for select to authenticated using (public.is_family_member(family_id))', t);
    execute format(
      'create policy %1$s_insert on public.%1$I for insert to authenticated with check (public.is_family_member(family_id))', t);
    execute format(
      'create policy %1$s_update on public.%1$I for update to authenticated using (public.is_family_member(family_id)) with check (public.is_family_member(family_id))', t);
    execute format(
      'create policy %1$s_delete on public.%1$I for delete to authenticated using (public.is_family_admin(family_id))', t);
  end loop;
end;
$$;

-- =====================================================================
-- GRANTs מפורשים
-- =====================================================================
revoke all on
  public.families, public.family_members, public.profiles, public.profile_pins,
  public.skill_levels, public.item_progress, public.sessions, public.activity_results,
  public.profile_badges, public.challenges, public.family_goals, public.messages,
  public.parent_tasks
from anon, authenticated;

grant select, update on public.families to authenticated;
grant select on public.family_members to authenticated;
grant select, insert, update, delete on
  public.profiles, public.skill_levels, public.item_progress, public.sessions,
  public.activity_results, public.profile_badges, public.challenges,
  public.family_goals, public.messages, public.parent_tasks
to authenticated;
-- profile_pins: אין הרשאה ל-authenticated בכוונה.

grant all on
  public.families, public.family_members, public.profiles, public.profile_pins,
  public.skill_levels, public.item_progress, public.sessions, public.activity_results,
  public.profile_badges, public.challenges, public.family_goals, public.messages,
  public.parent_tasks
to service_role;

-- =====================================================================
-- פונקציות שהאפליקציה קוראת להן (RPC)
-- =====================================================================

-- יצירת המשפחה בכניסה הראשונה + פרופיל הורה למנהל
create or replace function public.create_family(
  p_family_name  text,
  p_display_name text,
  p_birth_year   smallint,
  p_pin          text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := (select auth.uid());
  v_family  uuid;
  v_profile uuid;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if exists (select 1 from public.family_members where user_id = v_uid) then
    raise exception 'user already belongs to a family';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must be exactly 4 digits';
  end if;

  insert into public.families (name, created_by)
  values (p_family_name, v_uid)
  returning id into v_family;

  insert into public.family_members (family_id, user_id, role)
  values (v_family, v_uid, 'admin');

  insert into public.profiles (family_id, display_name, birth_year, kind, linked_user_id, avatar)
  values (v_family, p_display_name, p_birth_year, 'parent', v_uid, 'owl')
  returning id into v_profile;

  insert into public.profile_pins (profile_id, pin_hash)
  values (v_profile, extensions.crypt(p_pin, extensions.gen_salt('bf')));

  insert into public.skill_levels (profile_id, family_id, skill)
  select v_profile, v_family, s
  from unnest(array['phonics','vocabulary','grammar','reading','listening','writing']) as s;

  return v_family;
end;
$$;

-- הוספת לומד חדש (מנהל בלבד)
create or replace function public.create_profile(
  p_display_name text,
  p_birth_year   smallint,
  p_avatar       text,
  p_pin          text,
  p_kind         text default 'learner'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_family  uuid := public.my_family_id();
  v_profile uuid;
begin
  if v_family is null or not public.is_family_admin(v_family) then
    raise exception 'only the family admin can add profiles';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must be exactly 4 digits';
  end if;

  insert into public.profiles (family_id, display_name, birth_year, avatar, kind)
  values (v_family, p_display_name, p_birth_year, coalesce(p_avatar, 'fox'), coalesce(p_kind, 'learner'))
  returning id into v_profile;

  insert into public.profile_pins (profile_id, pin_hash)
  values (v_profile, extensions.crypt(p_pin, extensions.gen_salt('bf')));

  insert into public.skill_levels (profile_id, family_id, skill)
  select v_profile, v_family, s
  from unnest(array['phonics','vocabulary','grammar','reading','listening','writing']) as s;

  return v_profile;
end;
$$;

-- שינוי PIN (מנהל בלבד)
create or replace function public.set_profile_pin(p_profile_id uuid, p_pin text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_family uuid;
begin
  select family_id into v_family from public.profiles where id = p_profile_id;
  if v_family is null or not public.is_family_admin(v_family) then
    raise exception 'not allowed';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must be exactly 4 digits';
  end if;

  insert into public.profile_pins (profile_id, pin_hash, updated_at)
  values (p_profile_id, extensions.crypt(p_pin, extensions.gen_salt('bf')), now())
  on conflict (profile_id) do update
    set pin_hash = excluded.pin_hash, updated_at = excluded.updated_at;
end;
$$;

-- בדיקת PIN בכניסה לפרופיל
create or replace function public.verify_profile_pin(p_profile_id uuid, p_pin text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_family uuid;
  v_hash   text;
begin
  select p.family_id, pp.pin_hash
    into v_family, v_hash
  from public.profiles p
  left join public.profile_pins pp on pp.profile_id = p.id
  where p.id = p_profile_id;

  if v_family is null or not public.is_family_member(v_family) or v_hash is null or p_pin is null then
    return false;
  end if;

  return v_hash = extensions.crypt(p_pin, v_hash);
end;
$$;

-- הרשאות הרצה לפונקציות
revoke execute on function public.set_updated_at() from public, anon, authenticated;

revoke execute on function public.is_family_member(uuid) from public, anon;
revoke execute on function public.is_family_admin(uuid) from public, anon;
revoke execute on function public.my_family_id() from public, anon;
revoke execute on function public.create_family(text, text, smallint, text) from public, anon;
revoke execute on function public.create_profile(text, smallint, text, text, text) from public, anon;
revoke execute on function public.set_profile_pin(uuid, text) from public, anon;
revoke execute on function public.verify_profile_pin(uuid, text) from public, anon;

grant execute on function public.is_family_member(uuid) to authenticated, service_role;
grant execute on function public.is_family_admin(uuid) to authenticated, service_role;
grant execute on function public.my_family_id() to authenticated, service_role;
grant execute on function public.create_family(text, text, smallint, text) to authenticated, service_role;
grant execute on function public.create_profile(text, smallint, text, text, text) to authenticated, service_role;
grant execute on function public.set_profile_pin(uuid, text) to authenticated, service_role;
grant execute on function public.verify_profile_pin(uuid, text) to authenticated, service_role;

commit;
