import 'server-only'
import { cache } from 'react'
import { PostgrestClient } from '@supabase/postgrest-js'
import { SignJWT } from 'jose'
import { auth } from '@/auth'

const postgrestUrl = process.env.POSTGREST_URL!
const jwtSecret = new TextEncoder().encode(process.env.POSTGREST_JWT_SECRET!)

export class UnauthenticatedError extends Error {
    constructor() {
        super('UNAUTHENTICATED')
        this.name = 'UnauthenticatedError'
    }
}

export const getClient = cache(async (): Promise<PostgrestClient> => {
    const session = await auth()
    if (!session?.user?.id) throw new UnauthenticatedError()

    const token = await new SignJWT({ role: 'authenticated' })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(session.user.id)
        .setIssuedAt()
        .setExpirationTime('1h')
        .sign(jwtSecret)

    return new PostgrestClient(postgrestUrl, {
        schema: 'public',
        headers: { Authorization: `Bearer ${token}` },
    })
})

export const anonClient = new PostgrestClient(postgrestUrl, { schema: 'public' })
