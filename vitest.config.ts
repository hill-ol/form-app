import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
    resolve: {
        alias: {
            // These exact aliases must come before the generic '@' alias below,
            // since Vitest/Vite resolves aliases in order and '@/auth' would
            // otherwise already match '@' first.
            '@/auth': path.resolve(__dirname, './src/__mocks__/auth.ts'),
            '@': path.resolve(__dirname, './src'),
            // Next's bundler no-ops this on the server and only makes it throw
            // if accidentally bundled for the client; Vitest has neither
            // behavior, so stub it out for tests the same way.
            'server-only': path.resolve(__dirname, './src/lib/__mocks__/server-only.ts'),
        },
    },
    test: {
        environment: 'node',
        include: ['src/**/*.test.ts'],
    },
})
