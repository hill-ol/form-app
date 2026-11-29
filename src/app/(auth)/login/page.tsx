'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { signIn } from 'next-auth/react'
import TextInput from '@/components/ui/TextInput'
import PrimaryButton from '@/components/ui/PrimaryButton'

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
                <TextInput
                    type="email"
                    required
                    placeholder="Email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                />
                <TextInput
                    type="password"
                    required
                    placeholder="Password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                />
                {error && <p className="text-xs" style={{ color: '#DC2626' }}>{error}</p>}
                <PrimaryButton type="submit" loading={loading}>
                    {loading ? 'Logging in…' : 'Log in'}
                </PrimaryButton>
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