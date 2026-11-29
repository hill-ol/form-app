'use server'

import { anonClient } from './supabase'

export async function registerUser(
    email: string,
    password: string
): Promise<{ ok: true } | { ok: false; error: string }> {
    const { data, error } = await anonClient.rpc('register_user', {
        p_email: email,
        p_password: password,
    })

    if (error) {
        if (error.message?.includes('email_taken')) {
            return { ok: false, error: 'An account with this email already exists.' }
        }
        if (error.message?.includes('password_too_short')) {
            return { ok: false, error: 'Password must be at least 8 characters.' }
        }
        return { ok: false, error: 'Could not create account — check your connection.' }
    }
    if (!data || (data as unknown[]).length === 0) {
        return { ok: false, error: 'Could not create account.' }
    }
    return { ok: true }
}