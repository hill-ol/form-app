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

grant select on personal_records_view, hold_personal_records_view to web_anon;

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
  insert into workout_sessions (date, day_type, workout_type, name, duration_seconds, mood, sleep_hours, notes)
  values (
    (p_session->>'date')::date,
    p_session->>'day_type',
    p_session->>'workout_type',
    p_session->>'name',
    (p_session->>'duration_seconds')::integer,
    (p_session->>'mood')::integer,
    (p_session->>'sleep_hours')::numeric,
    p_session->>'notes'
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

    insert into exercise_logs (session_id, exercise_id, exercise_name, muscle_group, equipment, exercise_type)
    values (
      v_session.id,
      v_exercise->>'exercise_id',
      v_exercise->>'exercise_name',
      v_exercise->>'muscle_group',
      v_exercise->>'equipment',
      v_exercise->>'exercise_type'
    )
    returning id into v_exercise_log_id;

    v_set_number := 0;
    for v_set in select * from jsonb_array_elements(v_exercise->'sets')
    loop
      if (v_set->>'completed')::boolean then
        v_set_number := v_set_number + 1;
        insert into set_logs (exercise_log_id, set_number, reps, weight_lbs, duration_seconds, distance, completed)
        values (
          v_exercise_log_id,
          v_set_number,
          (v_set->>'reps')::integer,
          (v_set->>'weight_lbs')::numeric,
          (v_set->>'duration_seconds')::integer,
          (v_set->>'distance')::numeric,
          true
        );
      end if;
    end loop;
  end loop;

  return v_session;
end;
$$;

grant execute on function save_session_with_exercises(jsonb, jsonb) to web_anon;

-- ── RLS: this app has no auth, so every table is fully open to the anon
--   connection role below. Matches the existing period_logs convention.
alter table sleep_logs           disable row level security;
alter table workout_sessions     disable row level security;
alter table exercise_logs        disable row level security;
alter table set_logs             disable row level security;
alter table weekly_template      disable row level security;
alter table training_preferences disable row level security;
alter table daily_checkins       disable row level security;
alter table exercise_library     disable row level security;
alter table day_overrides        disable row level security;
alter table day_type_templates   disable row level security;
alter table period_logs          disable row level security;

-- ── PostgREST connection role ───────────────────────────────────────────
-- PostgREST connects to Postgres as this role for every request (this app
-- has no per-user auth, so there's no need for the anon/authenticated JWT
-- role-switching pattern Supabase uses — one role, full access).
-- CHANGE THE PASSWORD before running this against a real database.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'web_anon') then
    create role web_anon with login password 'change-me-before-deploying';
  end if;
end
$$;

grant usage on schema public to web_anon;
grant select, insert, update, delete on all tables in schema public to web_anon;
grant usage, select on all sequences in schema public to web_anon;
alter default privileges in schema public
  grant select, insert, update, delete on tables to web_anon;
