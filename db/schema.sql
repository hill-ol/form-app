-- form-app database schema
--
-- Reverse-engineered from every `.from('...')` call in src/lib/db.ts and the
-- handful of direct supabase calls in DataSection.tsx / FinishSummary.tsx /
-- AddWorkoutSheet.tsx / CycleSettings.tsx. Matches the app's existing
-- convention (see the embedded `period_logs` snippet in CycleSettings.tsx):
-- uuid primary keys, RLS disabled, a single low-privilege role for
-- PostgREST to connect as (no per-user auth in this app).
--
-- Run this once against a fresh Postgres database (Neon, self-hosted, etc.)
-- before pointing PostgREST at it. Safe to re-run (everything is
-- `if not exists`).

create extension if not exists pgcrypto; -- gen_random_uuid()

-- ── sleep_logs ──────────────────────────────────────────────────────────
create table if not exists sleep_logs (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  hours numeric not null,
  mood integer not null,
  created_at timestamptz not null default now()
);

-- ── workout_sessions ────────────────────────────────────────────────────
create table if not exists workout_sessions (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  day_type text not null,
  workout_type text not null,
  name text not null,
  duration_seconds integer,
  mood integer,
  sleep_hours numeric,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists workout_sessions_date_idx on workout_sessions (date desc);
create index if not exists workout_sessions_day_type_idx on workout_sessions (day_type);

-- ── exercise_logs ───────────────────────────────────────────────────────
create table if not exists exercise_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references workout_sessions (id) on delete cascade,
  exercise_id text not null,
  exercise_name text not null,
  muscle_group text,
  equipment text,
  exercise_type text,
  created_at timestamptz not null default now()
);
create index if not exists exercise_logs_session_id_idx on exercise_logs (session_id);
create index if not exists exercise_logs_exercise_id_idx on exercise_logs (exercise_id);
create index if not exists exercise_logs_created_at_idx on exercise_logs (created_at desc);

-- ── set_logs ────────────────────────────────────────────────────────────
create table if not exists set_logs (
  id uuid primary key default gen_random_uuid(),
  exercise_log_id uuid not null references exercise_logs (id) on delete cascade,
  set_number integer not null,
  reps integer,
  weight_lbs numeric,
  duration_seconds integer,
  distance numeric,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists set_logs_exercise_log_id_idx on set_logs (exercise_log_id);

-- ── weekly_template ─────────────────────────────────────────────────────
create table if not exists weekly_template (
  day_of_week integer primary key, -- 0=Sunday .. 6=Saturday
  day_type text not null,
  workout_type text not null,
  label text not null,
  updated_at timestamptz not null default now()
);

-- ── training_preferences (single row) ──────────────────────────────────
create table if not exists training_preferences (
  id uuid primary key default gen_random_uuid(),
  weekly_goal integer not null default 4,
  rest_duration_seconds integer not null default 90,
  rest_timer_default boolean not null default true,
  show_ai_coach boolean not null default true,
  period_start_date date,
  cycle_length_days integer,
  updated_at timestamptz not null default now()
);

-- ── daily_checkins ──────────────────────────────────────────────────────
create table if not exists daily_checkins (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  energy_level integer,
  coach_insight text,
  stress_flag boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── exercise_library ────────────────────────────────────────────────────
-- id is a text slug (e.g. "bench-press", "custom-1721676600000"), not a uuid.
create table if not exists exercise_library (
  id text primary key,
  name text not null,
  day_types text[] not null default '{}',
  muscle_groups text[] not null default '{}',
  primary_muscle text,
  equipment text[] not null default '{}',
  movement_type text,
  current_weight numeric,
  exercise_type text,
  notes text,
  is_custom boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── day_overrides ───────────────────────────────────────────────────────
create table if not exists day_overrides (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  day_type text not null,
  label text not null,
  is_logged boolean not null default false,
  updated_at timestamptz not null default now()
);
create index if not exists day_overrides_date_idx on day_overrides (date);

-- ── day_type_templates ──────────────────────────────────────────────────
create table if not exists day_type_templates (
  id uuid primary key default gen_random_uuid(),
  day_type text not null,
  exercise_id text not null,
  exercise_name text not null,
  sets integer not null,
  target_distance numeric,
  display_order integer not null default 0,
  unique (day_type, exercise_id)
);

-- ── period_logs ─────────────────────────────────────────────────────────
create table if not exists period_logs (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  created_at timestamptz not null default now()
);

-- ── personal-records views ─────────────────────────────────────────────
-- One row per exercise: its all-time best set and when it happened.
-- Collapses what used to be a full-table scan over set_logs into a lookup
-- bounded by the number of distinct exercises, not the number of sets ever logged.
create or replace view personal_records_view as
select distinct on (el.exercise_name)
    el.exercise_name as exercise,
    sl.weight_lbs as weight,
    ws.date as date
from set_logs sl
    join exercise_logs el on el.id = sl.exercise_log_id
    join workout_sessions ws on ws.id = el.session_id
where sl.weight_lbs is not null
order by el.exercise_name, sl.weight_lbs desc, sl.created_at desc;

create or replace view hold_personal_records_view as
select distinct on (el.exercise_name)
    el.exercise_name as exercise,
    sl.duration_seconds as duration,
    ws.date as date
from set_logs sl
    join exercise_logs el on el.id = sl.exercise_log_id
    join workout_sessions ws on ws.id = el.session_id
where sl.duration_seconds is not null
order by el.exercise_name, sl.duration_seconds desc, sl.created_at desc;

-- Views run as their owner by default, not the calling role -- without this,
-- RLS on the underlying tables (set_logs/exercise_logs/workout_sessions)
-- would be silently bypassed for anyone querying through these views.
alter view personal_records_view set (security_invoker = true);
alter view hold_personal_records_view set (security_invoker = true);

-- ── save_session_with_exercises RPC ─────────────────────────────────────
-- Saves a session + all its exercise_logs + set_logs in one round-trip,
-- inside one transaction. Replaces the old client-side loop (1 insert per
-- exercise + 1 insert per exercise's sets = up to ~17 requests for an
-- 8-exercise session) with a single call. Because it's all one Postgres
-- function invocation, a failure partway through automatically rolls back
-- the whole transaction -- no manual "delete the session" cleanup needed
-- client-side, and no reliance on bulk-insert RETURNING order to correlate
-- exercise_logs back to their sets (that correlation happens here, in
-- plain procedural code, via each exercise_log's freshly-returned id).
create or replace function save_session_with_exercises(
  p_session jsonb,
  p_exercises jsonb
) returns workout_sessions
language plpgsql
as $$
declare
  v_session workout_sessions;
  v_exercise jsonb;
  v_set jsonb;
  v_exercise_log_id uuid;
  v_set_number integer;
begin
  insert into workout_sessions (date, day_type, workout_type, name, duration_seconds, mood, sleep_hours, notes, user_id)
  values (
    (p_session->>'date')::date,
    p_session->>'day_type',
    p_session->>'workout_type',
    p_session->>'name',
    (p_session->>'duration_seconds')::integer,
    (p_session->>'mood')::integer,
    (p_session->>'sleep_hours')::numeric,
    p_session->>'notes',
    requesting_user_id()
  )
  returning * into v_session;

  for v_exercise in select * from jsonb_array_elements(p_exercises)
  loop
    -- Skip exercises with no completed sets (matches the old client-side
    -- `if (completedSets.length === 0) continue`).
    if not exists (
      select 1 from jsonb_array_elements(v_exercise->'sets') s
      where (s->>'completed')::boolean
    ) then
      continue;
    end if;

    insert into exercise_logs (session_id, exercise_id, exercise_name, muscle_group, equipment, exercise_type, user_id)
    values (
      v_session.id,
      v_exercise->>'exercise_id',
      v_exercise->>'exercise_name',
      v_exercise->>'muscle_group',
      v_exercise->>'equipment',
      v_exercise->>'exercise_type',
      requesting_user_id()
    )
    returning id into v_exercise_log_id;

    v_set_number := 0;
    for v_set in select * from jsonb_array_elements(v_exercise->'sets')
    loop
      if (v_set->>'completed')::boolean then
        v_set_number := v_set_number + 1;
        insert into set_logs (exercise_log_id, set_number, reps, weight_lbs, duration_seconds, distance, completed, user_id)
        values (
          v_exercise_log_id,
          v_set_number,
          (v_set->>'reps')::integer,
          (v_set->>'weight_lbs')::numeric,
          (v_set->>'duration_seconds')::integer,
          (v_set->>'distance')::numeric,
          true,
          requesting_user_id()
        );
      end if;
    end loop;
  end loop;

  return v_session;
end;
$$;

-- ── save_day_override RPC ────────────────────────────────────────────────
-- Upserts a calendar-day override atomically on (user_id, date), replacing
-- the old client-side delete-then-insert (racy under a double-submit, and
-- could leave two rows for the same date since nothing enforced
-- uniqueness). Preserves the same "don't clobber an already-logged day"
-- rule the old code's `.eq('is_logged', false)` delete filter enforced:
-- if a row already exists with is_logged = true, the `where` clause below
-- makes this a silent no-op, matching the fact that the UI never surfaced
-- that distinction anyway.
create or replace function save_day_override(
  p_date date,
  p_day_type text,
  p_label text
) returns void
language plpgsql
as $$
begin
  insert into day_overrides (date, day_type, label, is_logged, updated_at, user_id)
  values (p_date, p_day_type, p_label, false, now(), requesting_user_id())
  on conflict (user_id, date) do update
    set day_type = excluded.day_type,
        label = excluded.label,
        updated_at = excluded.updated_at
    where day_overrides.is_logged = false;
end;
$$;

-- ── users (multi-user auth) ──────────────────────────────────────────────
-- Reuses pgcrypto (already enabled above for gen_random_uuid()) for bcrypt
-- hashing via crypt()/gen_salt('bf') -- no new extension, no new Node
-- password library. Password verification happens entirely inside Postgres
-- via the two security-definer functions below, which run as this table's
-- owner and so bypass its RLS; no other role is ever granted direct access
-- to this table, so password hashes are never queryable over the wire.
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);
alter table users enable row level security; -- no policies defined, on purpose: unreachable except via the functions below

create or replace function register_user(p_email text, p_password text)
returns table(id uuid, email text)
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(trim(p_email));
  v_id uuid;
begin
  if p_password is null or length(p_password) < 8 then
    raise exception 'password_too_short';
  end if;
  insert into users (email, password_hash)
  values (v_email, crypt(p_password, gen_salt('bf', 10)))
  returning users.id into v_id;
  return query select v_id, v_email;
exception when unique_violation then
  raise exception 'email_taken';
end;
$$;

create or replace function verify_login(p_email text, p_password text)
returns table(id uuid, email text)
language plpgsql security definer set search_path = public as $$
declare v_user users%rowtype;
begin
  select * into v_user from users where users.email = lower(trim(p_email));
  if v_user.id is null then return; end if;
  if v_user.password_hash = crypt(p_password, v_user.password_hash) then
    return query select v_user.id, v_user.email;
  end if;
end;
$$;

-- ── requesting_user_id() ────────────────────────────────────────────────
-- Mirrors Supabase's auth.uid() for a self-hosted PostgREST. Confirmed
-- empirically (local rig, same postgrest:v12.2.3 image used in production):
-- this PostgREST version exposes JWT claims as the single legacy JSON GUC
-- (request.jwt.claims), not per-claim GUCs -- do not "simplify" this to
-- current_setting('request.jwt.claim.sub', ...), it will silently return
-- null for every request and every RLS policy below will deny everyone.
create or replace function requesting_user_id() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid
$$;

-- ── user_id columns ──────────────────────────────────────────────────────
-- Nullable here so this can run against a live database with existing
-- single-user data without erroring. See db/MULTI_USER_MIGRATION.md for the
-- one-time backfill + NOT NULL/primary-key tightening
-- (db/schema-tighten-after-backfill.sql) that must follow before this is
-- load-bearing in production.
alter table sleep_logs           add column if not exists user_id uuid references users(id) on delete cascade;
alter table workout_sessions     add column if not exists user_id uuid references users(id) on delete cascade;
alter table exercise_logs        add column if not exists user_id uuid references users(id) on delete cascade;
alter table set_logs             add column if not exists user_id uuid references users(id) on delete cascade;
alter table weekly_template      add column if not exists user_id uuid references users(id) on delete cascade;
alter table training_preferences add column if not exists user_id uuid references users(id) on delete cascade;
alter table daily_checkins       add column if not exists user_id uuid references users(id) on delete cascade;
alter table exercise_library     add column if not exists user_id uuid references users(id) on delete cascade;
alter table day_overrides        add column if not exists user_id uuid references users(id) on delete cascade;
alter table day_type_templates   add column if not exists user_id uuid references users(id) on delete cascade;
alter table period_logs          add column if not exists user_id uuid references users(id) on delete cascade;

-- Auto-stamp user_id on every future insert, so db.ts's insert payloads
-- need zero changes.
alter table sleep_logs           alter column user_id set default requesting_user_id();
alter table workout_sessions     alter column user_id set default requesting_user_id();
alter table exercise_logs        alter column user_id set default requesting_user_id();
alter table set_logs             alter column user_id set default requesting_user_id();
alter table weekly_template      alter column user_id set default requesting_user_id();
alter table training_preferences alter column user_id set default requesting_user_id();
alter table daily_checkins       alter column user_id set default requesting_user_id();
alter table exercise_library     alter column user_id set default requesting_user_id();
alter table day_overrides        alter column user_id set default requesting_user_id();
alter table day_type_templates   alter column user_id set default requesting_user_id();
alter table period_logs          alter column user_id set default requesting_user_id();

-- ── composite unique constraints ─────────────────────────────────────────
-- Safe to apply before any backfill: NULLs are mutually distinct under a
-- UNIQUE constraint, so this can't collide with pre-migration rows.
alter table sleep_logs      drop constraint if exists sleep_logs_date_key;
alter table sleep_logs      add constraint sleep_logs_user_date_key unique (user_id, date);
alter table daily_checkins  drop constraint if exists daily_checkins_date_key;
alter table daily_checkins  add constraint daily_checkins_user_date_key unique (user_id, date);
alter table period_logs     drop constraint if exists period_logs_date_key;
alter table period_logs     add constraint period_logs_user_date_key unique (user_id, date);
alter table day_type_templates drop constraint if exists day_type_templates_day_type_exercise_id_key;
alter table day_type_templates add constraint day_type_templates_user_day_type_exercise_id_key
  unique (user_id, day_type, exercise_id);
alter table training_preferences drop constraint if exists training_preferences_user_id_key;
alter table training_preferences add constraint training_preferences_user_id_key unique (user_id);

-- weekly_template and exercise_library can't get their real composite
-- primary key yet (PK columns can't be nullable pre-backfill -- see
-- db/schema-tighten-after-backfill.sql), but a plain unique index is all
-- PostgREST's upsert onConflict needs, and -- same as the constraints
-- above -- NULLs are mutually distinct so this is safe pre-backfill too.
-- Without this, saveWeeklyTemplate/saveExerciseToLibrary's upserts 42P10
-- against any database that hasn't run the tighten script yet (every
-- fresh local docker-compose rig, and production during the deploy ->
-- backfill window).
create unique index if not exists weekly_template_user_day_key on weekly_template (user_id, day_of_week);
create unique index if not exists exercise_library_user_id_key on exercise_library (user_id, id);

-- ── performance indexes ──────────────────────────────────────────────────
-- RLS makes user_id an implicit filter on every query now. These replace
-- single-column indexes that no longer serve any real query on their own
-- (nothing queries exercise_id/created_at without also being scoped to one
-- user), and add what's actually missing for the queries db.ts runs today.

-- workout_sessions: every recent/calendar query is `.eq a date order, now
-- also filtered by user_id -- the old date-only index made Postgres scan
-- every user's rows in date order before filtering down to one user's.
drop index if exists workout_sessions_date_idx;
create index if not exists workout_sessions_user_date_idx on workout_sessions (user_id, date desc);

-- exercise_logs: two real access patterns in db.ts --
--  (a) getExerciseHistory: one specific exercise, ordered by recency
--  (b) getProgressionSuggestions: *all* of a user's exercise_logs, ordered
--      by recency, no exercise_id filter
drop index if exists exercise_logs_exercise_id_idx;
drop index if exists exercise_logs_created_at_idx;
create index if not exists exercise_logs_user_exercise_created_idx on exercise_logs (user_id, exercise_id, created_at desc);
create index if not exists exercise_logs_user_created_idx on exercise_logs (user_id, created_at desc);

-- set_logs: db.ts's own calls always reach this table through the already-
-- indexed exercise_log_id join. The personal-records views are the
-- exception -- they scan set_logs directly as their driving table, each
-- filtered by a different not-null column, so partial indexes matching
-- each view's own filter are what actually serves them.
create index if not exists set_logs_user_weight_idx on set_logs (user_id) where weight_lbs is not null;
create index if not exists set_logs_user_duration_idx on set_logs (user_id) where duration_seconds is not null;

-- day_overrides never had a unique constraint on date, even pre-migration
-- (just a plain index) -- save_day_override below relies on this to make
-- its upsert atomic instead of the old racy app-level delete-then-insert.
drop index if exists day_overrides_date_idx;
alter table day_overrides add constraint day_overrides_user_date_key unique (user_id, date);

-- ── PostgREST connection roles ───────────────────────────────────────────
-- PostgREST now connects as `authenticator`, which switches (via `SET ROLE`,
-- driven by the JWT's `role` claim -- or PGRST_DB_ANON_ROLE when there's no
-- JWT at all) into either `web_anon` (register/login only, see grants
-- below) or `authenticated` (everything else, scoped by the RLS policies
-- below). CHANGE THE PASSWORD before running this against a real database.
-- Created here, before the RLS policies below, since those policies name
-- `authenticated` and creating them first would fail with "role does not
-- exist".
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    create role authenticator noinherit login password 'change-me-before-deploying';
  end if;
end
$$;
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'web_anon') then
    create role web_anon nologin noinherit;
  end if;
end
$$;
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
end
$$;
-- Re-asserted every run so a database migrated from the old single-role
-- setup (where web_anon was itself a login role) ends up in the right state
-- too, not just a freshly created one.
alter role web_anon nologin noinherit;
grant web_anon to authenticator;
grant authenticated to authenticator;

revoke all on all tables in schema public from web_anon;
revoke select on personal_records_view, hold_personal_records_view from web_anon;
revoke execute on function save_session_with_exercises(jsonb, jsonb) from web_anon;
revoke execute on function save_day_override(date, text, text) from web_anon;
alter default privileges in schema public revoke select, insert, update, delete on tables from web_anon;
-- (No sequence grants to revoke -- every PK in this schema uses
-- gen_random_uuid(), not serial/identity, so there have never been any
-- sequences here; the old blanket sequence grant was always a no-op.)

grant usage on schema public to web_anon, authenticated;
grant execute on function register_user(text, text) to web_anon;
grant execute on function verify_login(text, text) to web_anon;

grant select, insert, update, delete on
  sleep_logs, workout_sessions, exercise_logs, set_logs, weekly_template,
  training_preferences, daily_checkins, exercise_library, day_overrides,
  day_type_templates, period_logs
to authenticated;
grant select on personal_records_view, hold_personal_records_view to authenticated;
grant execute on function save_session_with_exercises(jsonb, jsonb) to authenticated;
grant execute on function save_day_override(date, text, text) to authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

-- ── RLS: enable + one owner policy per table ─────────────────────────────
alter table sleep_logs           enable row level security;
alter table workout_sessions     enable row level security;
alter table exercise_logs        enable row level security;
alter table set_logs             enable row level security;
alter table weekly_template      enable row level security;
alter table training_preferences enable row level security;
alter table daily_checkins       enable row level security;
alter table exercise_library     enable row level security;
alter table day_overrides        enable row level security;
alter table day_type_templates   enable row level security;
alter table period_logs          enable row level security;

drop policy if exists owner_access on sleep_logs;
create policy owner_access on sleep_logs for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
drop policy if exists owner_access on workout_sessions;
create policy owner_access on workout_sessions for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
drop policy if exists owner_access on exercise_logs;
create policy owner_access on exercise_logs for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
drop policy if exists owner_access on set_logs;
create policy owner_access on set_logs for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
drop policy if exists owner_access on weekly_template;
create policy owner_access on weekly_template for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
drop policy if exists owner_access on training_preferences;
create policy owner_access on training_preferences for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
drop policy if exists owner_access on daily_checkins;
create policy owner_access on daily_checkins for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
drop policy if exists owner_access on exercise_library;
create policy owner_access on exercise_library for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
drop policy if exists owner_access on day_overrides;
create policy owner_access on day_overrides for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
drop policy if exists owner_access on day_type_templates;
create policy owner_access on day_type_templates for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
drop policy if exists owner_access on period_logs;
create policy owner_access on period_logs for all to authenticated
  using (user_id = requesting_user_id()) with check (user_id = requesting_user_id());
