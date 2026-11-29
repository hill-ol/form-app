import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import { anonClient } from '@/lib/supabase'

interface VerifyLoginRow {
    id: string
    email: string
}

export const { handlers, auth, signIn, signOut } = NextAuth({
    providers: [
        Credentials({
            credentials: {
                email: { label: 'Email', type: 'email' },
                password: { label: 'Password', type: 'password' },
            },
            async authorize(credentials) {
                const email = credentials?.email
                const password = credentials?.password
                if (typeof email !== 'string' || typeof password !== 'string') return null

                const { data, error } = await anonClient.rpc('verify_login', {
                    p_email: email,
                    p_password: password,
                })
                if (error || !data || (data as VerifyLoginRow[]).length === 0) return null

                const user = (data as VerifyLoginRow[])[0]
                return { id: user.id, email: user.email }
            },
        }),
    ],
    session: { strategy: 'jwt' },
    pages: { signIn: '/login' },
    callbacks: {
        authorized({ request, auth }) {
            const path = request.nextUrl.pathname
            if (path.startsWith('/login') || path.startsWith('/signup')) return true
            return !!auth?.user
        },
        jwt({ token, user }) {
            if (user) token.id = user.id
            return token
        },
        session({ session, token }) {
            if (session.user) session.user.id = token.id as string
            return session
        },
    },
})