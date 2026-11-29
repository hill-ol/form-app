// Next.js's own bundler turns `server-only` into a no-op when compiling for
// the server and only makes it throw if accidentally bundled for the
// client. Vitest runs in plain Node with neither of those behaviors, so the
// real package's unconditional throw would break any test that imports a
// module transitively importing db.ts/supabase.ts. This alias (wired up in
// vitest.config.ts) restores the "no-op on the server" half of that
// behavior for tests.
export {}
