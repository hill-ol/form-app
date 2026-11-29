'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { signIn } from 'next-auth/react'

function LoginForm() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setLoading(true)
        setError(null)
        const result = await signIn('credentials', { email, password, redirect: false })
        if (result?.error) {
            setError('Incorrect email or password.')
            setLoading(false)
            return
        }
        router.push(searchParams.get('callbackUrl') || '/')
    }

    return (
        <div className="w-full max-w-sm">
            <p className="text-2xl font-black tracking-tight mb-1">
                FORM <span style={{ color: 'var(--pink)' }}>.</span>
            </p>
            <p className="text-sm mb-6" style={{ color: 'var(--muted)' }}>Log in</p>

            <form onSubmit={handleSubmit} className="space-y-3">
                <input
                    type="email"
                    required
                    placeholder="Email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl text-sm"
                    style={{ border: '1px solid var(--border)', background: '#fff' }}
                />
                <input
                    type="password"
                    required
                    placeholder="Password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl text-sm"
                    style={{ border: '1px solid var(--border)', background: '#fff' }}
                />
                {error && <p className="text-xs" style={{ color: '#DC2626' }}>{error}</p>}
                <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 rounded-full font-black uppercase tracking-widest text-xs transition-all active:scale-95"
                    style={{
                        background: 'var(--pink)', color: '#fff', border: 'none',
                        cursor: loading ? 'default' : 'pointer', opacity: loading ? 0.6 : 1,
                    }}>
                    {loading ? 'Logging in…' : 'Log in'}
                </button>
            </form>

            <p className="text-xs text-center mt-5" style={{ color: 'var(--muted)' }}>
                Don&apos;t have an account?{' '}
                <a href="/signup" className="font-bold" style={{ color: 'var(--pink)' }}>Sign up</a>
            </p>
        </div>
    )
}

export default function LoginPage() {
    return (
        <div className="min-h-screen flex items-center justify-center px-6" style={{ backgroundColor: 'var(--cream)' }}>
            <Suspense>
                <LoginForm />
            </Suspense>
        </div>
    )
}