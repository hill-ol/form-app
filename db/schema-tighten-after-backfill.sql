-- ⚠ DO NOT run this against a database with pre-migration data until every
--   row in every table below has a non-null user_id. Running early will
--   error out (NOT NULL violations) rather than corrupt anything, but it's
--   not meant to be run blind -- see db/MULTI_USER_MIGRATION.md for the full
--   backfill runbook this depends on.
--
-- Safe to run immediately (no backfill needed first) against a fresh
-- database with no existing rows -- e.g. the local docker-compose test rig,
-- right after db/schema.sql.
--
-- This is deliberately a separate file from schema.sql, not appended to it:
-- schema.sql is "safe to always re-run" by design, and these statements are
-- not -- they're a one-time step in the production cutover sequence.

alter table sleep_logs           alter column user_id set not null;
alter table workout_sessions     alter column user_id set not null;
alter table exercise_logs        alter column user_id set not null;
alter table set_logs             alter column user_id set not null;
alter table weekly_template      alter column user_id set not null;
alter table training_preferences alter column user_id set not null;
alter table daily_checkins       alter column user_id set not null;
alter table exercise_library     alter column user_id set not null;
alter table day_overrides        alter column user_id set not null;
alter table day_type_templates   alter column user_id set not null;
alter table period_logs          alter column user_id set not null;

-- weekly_template's PK was just day_of_week (one default schedule, single
-- user); becomes composite now that each user has their own. Drops the
-- temporary unique index schema.sql created (onConflict's pre-backfill
-- stand-in) so there's no redundant duplicate index once the real PK
-- (which Postgres backs with its own index) is in place.
drop index if exists weekly_template_user_day_key;
alter table weekly_template drop constraint if exists weekly_template_pkey;
alter table weekly_template add primary key (user_id, day_of_week);

-- exercise_library's PK was just the text slug id (e.g. "bench-press"),
-- globally unique; two different users both having a "Bench Press" entry
-- would otherwise collide on insert. Same temporary-index cleanup as above.
drop index if exists exercise_library_user_id_key;
alter table exercise_library drop constraint if exists exercise_library_pkey;
alter table exercise_library add primary key (user_id, id);
