// src/auth.ts (NextAuth config) needs the live Next.js runtime (`next/server`),
// which isn't resolvable under Vitest's plain Node environment. Any module
// that imports from db.ts transitively imports this, even if the test only
// exercises db.ts's pure helper functions and never actually calls
// something that reaches getClient()/auth(). Aliased in vitest.config.ts.
// If a test ever needs getClient() to actually resolve a session, mock this
// module's `auth` export directly in that test file instead of relying on
// this default.
export async function auth() {
    return null
}
