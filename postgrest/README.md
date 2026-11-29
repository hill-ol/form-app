# Neon + self-hosted PostgREST, with multi-user auth

The app talks to a self-hosted PostgREST server (Render) in front of Neon
Postgres via `@supabase/postgrest-js`'s plain REST query builder
(`.from().select()...`). PostgREST itself never does auth — that's handled
by Auth.js (`src/auth.ts`) in the Next.js app, which mints a short-lived
per-request JWT and hands it to PostgREST, which maps it to a Postgres role
and lets row-level security (RLS) do the rest. See `../db/schema.sql` for
the full role/RLS setup and `../db/MULTI_USER_MIGRATION.md` for the one-time
record of how the original single-user database was cut over to this model.

(This originally targeted Fly.io — see `fly.toml` — but Fly now requires a card
on file before creating any app, even free ones, so we moved to Render, which
doesn't for a single free web service.)

## 0. Try it locally first (optional but recommended)

From this directory:
```bash
docker compose up
```
This spins up a throwaway Postgres (seeded with `../db/schema.sql` automatically)
and PostgREST on `http://localhost:3002` (see `docker-compose.yml` for the
exact port mapping — remapped from PostgREST's default to avoid clashing with
other local services). Point `.env.local` at it temporarily:
```
POSTGREST_URL=http://localhost:3002
POSTGREST_JWT_SECRET=local-dev-only-test-secret-not-for-prod
AUTH_SECRET=<any random string — generate one with `npx auth secret`>
```
`POSTGREST_JWT_SECRET` here must match the `PGRST_JWT_SECRET` set on the
local `postgrest` container in `docker-compose.yml`. Run `npm run dev`,
sign up through `/signup`, and click around — if it works here, the same
setup will work in production. Tear down with `docker compose down -v` when
done.

## 1. Create the Neon project

1. Sign up at [neon.tech](https://neon.tech) (free tier: 0.5GB storage, auto-suspends
   when idle and **wakes automatically on the next query** — no manual "unpause"
   button to hunt for, unlike Supabase).
2. Create a project. Note the **region** — pick the one closest to Render's `oregon`
   region (or change `region:` in `render.yaml` / the dashboard to match Neon instead).
3. Open the SQL Editor for your new project and run the contents of
   [`../db/schema.sql`](../db/schema.sql) — but first **change the placeholder
   password**:
   ```sql
   create role authenticator noinherit login password 'PICK-A-REAL-PASSWORD-HERE';
   ```
   (edit that line in `schema.sql` before running it, or run the file as-is and
   then `alter role authenticator with password 'PICK-A-REAL-PASSWORD-HERE';` after).
   PostgREST connects as this role and `SET ROLE`s into either `web_anon`
   (unauthenticated — only `register_user`/`verify_login` are reachable) or
   `authenticated` (everything else, scoped per-row by RLS) depending on the
   JWT it's handed.
4. From the Neon dashboard, grab the connection string for the `authenticator`
   role specifically (Neon lets you pick which role's credentials to show) —
   it'll look like:
   ```
   postgres://authenticator:PICK-A-REAL-PASSWORD-HERE@ep-xxxx-xxxx.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
   Save this — it's `PGRST_DB_URI` in step 2 below.

## 2. Deploy PostgREST on Render (dashboard, no repo connection needed)

1. Sign up at [render.com](https://render.com) — no card required for a free web service.
2. **New +** → **Web Service** → choose **"Deploy an existing image from a registry"**
   (this skips connecting a GitHub repo entirely — we're just running a public image).
3. Image URL: `docker.io/postgrest/postgrest:v12.2.3`
4. Name: `form-app-db-api` (or whatever — you'll get a `<name>.onrender.com` URL).
5. Instance type: **Free**.
6. Port: `3000` (PostgREST's default).
7. Add environment variables:
   | Key | Value |
   |---|---|
   | `PGRST_DB_URI` | `postgres://authenticator:PICK-A-REAL-PASSWORD-HERE@ep-xxxx-xxxx.us-east-2.aws.neon.tech/neondb?sslmode=require` |
   | `PGRST_DB_SCHEMA` | `public` |
   | `PGRST_DB_ANON_ROLE` | `web_anon` |
   | `PGRST_JWT_SECRET` | a strong random secret — must exactly match the Next.js app's `POSTGREST_JWT_SECRET` env var, or every request will get rejected as unauthorized |
   | `PGRST_SERVER_PORT` | `3000` |
   | `PGRST_DB_PREPARED_STATEMENTS` | `false` |
8. Create Web Service. Render will pull the image and deploy — first deploy takes
   a minute or two.

`render.yaml` in this folder documents the same config if you'd rather connect
the repo and use Render's Blueprint flow instead — functionally identical.

## 3. Verify it's alive

```bash
curl https://<your-app-name>.onrender.com/workout_sessions
```
Should return a permission-denied error (not a connection failure) — there's
no valid JWT in that request, so PostgREST correctly falls back to `web_anon`,
which has no table access anymore. If it hangs on the first request, that's
Render's free-tier cold start (spins down after 15 min idle, ~30-60s to wake
back up) — just retry.

## 4. Point the app at it

In `.env.local` (or your hosting provider's production env vars):
```
POSTGREST_URL=https://<your-app-name>.onrender.com
POSTGREST_JWT_SECRET=<the same strong secret set as PGRST_JWT_SECRET on Render>
AUTH_SECRET=<a separate random secret for Auth.js's own session cookie — generate with `npx auth secret`>
```
`src/lib/supabase.ts` is server-only: it looks up the current Auth.js session,
signs a short-lived (1h) HS256 JWT scoped to that user's id, and uses it to
construct a `PostgrestClient` (from `@supabase/postgrest-js`) per request —
PostgREST then maps that JWT to the `authenticated` role, and RLS scopes
every query to that user's own rows. There's no "anon key" anymore; every
authenticated request carries a real, server-signed JWT.

**One unrelated code detail carried over from the original Supabase move**:
`supabase-js`'s `createClient()` always hardcodes a `/rest/v1` path prefix on
every request, matching Supabase's own gateway routing — but a standalone
PostgREST serves tables at the bare root. That's why `supabase.ts` constructs
a `PostgrestClient` directly instead of using `createClient`. `src/lib/db.ts`
needed no changes for this — the `.from()` query builder API is identical
either way.

Restart `npm run dev` after editing `.env.local` and confirm the dashboard loads
data instead of showing the old "Failed to load..." errors.

## Notes

- **Cost**: Neon's free tier and Render's free web service tier should cover a
  single-user app like this indefinitely, at the price of a cold start after
  15 minutes of inactivity.
- **Cold starts**: if the ~30-60s wake-up delay bothers you, Render's cheapest
  paid tier ($7/mo) keeps the service warm — not necessary to start.
- **Schema changes going forward**: since there's no Supabase Studio anymore, use
  Neon's built-in SQL editor (or `psql "postgres://authenticator:...@.../neondb"`)
  to run migrations by hand. Keep `../db/schema.sql` updated as the source of
  truth — it's written to be safely re-runnable against a live database.
- **Backups**: Neon's free tier keeps point-in-time recovery for a short window;
  don't rely on it long-term for data you can't afford to lose.
- **`08P01: prepared statement "..." already exists` / `already in use` errors**:
  Neon's connection string is usually the *pooled* endpoint (hostname contains
  `-pooler`), which routes through Neon's built-in PgBouncer in transaction
  mode. PostgREST enables server-side prepared statements by default, but
  those don't survive transaction-mode pooling — each transaction can land on
  a different physical backend connection, so a statement name prepared on
  one connection collides with (or vanishes from under) another. Fixed by
  setting `PGRST_DB_PREPARED_STATEMENTS=false`, which makes PostgREST use the
  simple query protocol instead. If this ever recurs, confirm that env var is
  still set on the Render service (it's not something the app or schema
  controls) — or switch `PGRST_DB_URI` to Neon's *unpooled* connection string
  instead, at the cost of PostgREST managing its own connection limit against
  Neon directly.
- **`fly.toml` / `docker-compose.yml`'s Fly bits**: left in place in case you add
  a card to Fly later and want to switch — nothing else in this folder depends on it.
