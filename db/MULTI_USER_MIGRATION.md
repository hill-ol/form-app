# Multi-user migration: production cutover runbook

One-time steps to move the real Neon database from single-user (no auth) to
multi-user (RLS scoped by `user_id`). Run in order, against the real
database, once the rest of the multi-user app (Auth.js, the `db.ts` request-scoped
client, `/login`/`/signup`, onboarding) is implemented and ready to deploy.

1. **Run `db/schema.sql` (Part 1) against production.** Every existing row
   now has `user_id IS NULL`. RLS makes all of it invisible to everyone from
   this moment on -- fails closed, not exposed to the wrong account, but the
   still-running old no-auth app code will start erroring immediately since
   `web_anon` just lost its table grants. Expect a short outage window here.
2. **Deploy the new Next.js code + updated Render env vars** for the
   PostgREST service, back-to-back with step 1:
   - `PGRST_JWT_SECRET` -- set to the same value as the app's
     `POSTGREST_JWT_SECRET`.
   - `PGRST_DB_URI` -- switch from the old `web_anon` connection string to
     the new `authenticator` role's (same host/db, new username/password).
3. **Sign up for real**, once, through `/signup`. Grab the new user's id:
   ```sql
   select id from users where email = 'you@example.com';
   ```
4. **Backfill all 11 tables**, substituting that id:
   ```sql
   update sleep_logs           set user_id = '<your-id>' where user_id is null;
   update workout_sessions     set user_id = '<your-id>' where user_id is null;
   update exercise_logs        set user_id = '<your-id>' where user_id is null;
   update set_logs              set user_id = '<your-id>' where user_id is null;
   update weekly_template       set user_id = '<your-id>' where user_id is null;
   update training_preferences  set user_id = '<your-id>' where user_id is null;
   update daily_checkins         set user_id = '<your-id>' where user_id is null;
   update exercise_library        set user_id = '<your-id>' where user_id is null;
   update day_overrides            set user_id = '<your-id>' where user_id is null;
   update day_type_templates        set user_id = '<your-id>' where user_id is null;
   update period_logs                set user_id = '<your-id>' where user_id is null;
   ```
5. **Run `db/schema-tighten-after-backfill.sql`** now that every row has a
   non-null `user_id` (adds the `NOT NULL` constraints and the two composite
   primary keys on `weekly_template` and `exercise_library`).
6. **Reload the app** and confirm:
   - Historical workouts/sleep/etc. reappear under your session, correctly
     attributed.
   - `personal_records_view`/`hold_personal_records_view` still compute
     correctly (they now run with `security_invoker = true`, so they're
     scoped by your session like everything else).
   - Logging a brand-new session end-to-end through
     `save_session_with_exercises` works against the live Render+Neon stack.

## If something goes wrong between steps 1-5

Every statement in both SQL files is either additive (new nullable column,
new table, new role) or reversible by re-running the opposite `alter`/`drop
policy` -- there's no data deletion anywhere in this migration. If the app is
broken after step 1 but before step 3 (expected -- this is the planned
outage window), the fastest way back to a working single-user app is to
revert the role/grant block at the bottom of `db/schema.sql` by hand (point
`PGRST_DB_URI` back at a `login`-capable `web_anon` and re-grant it direct
table access) rather than trying to partially backfill under time pressure.
