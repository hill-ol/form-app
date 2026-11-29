'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import TextInput from '@/components/ui/TextInput'
import PrimaryButton from '@/components/ui/PrimaryButton'

export default function SignupPage() {
    const router = useRouter()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault()
        setLoading(true)
        setError(null)
        try {
            const { registerUser } = await import('@/lib/authActions')
            const result = await registerUser(email, password)
            if (!result.ok) {
                setError(result.error)
                setLoading(false)
                return
            }
            const signInResult = await signIn('credentials', { email, password, redirect: false })
            if (signInResult?.error) {
                setError('Account created, but sign-in failed — try logging in.')
                setLoading(false)
                return
            }
            router.push('/onboarding')
        } catch {
            setError('Something went wrong — check your connection.')
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center px-6" style={{ backgroundColor: 'var(--cream)' }}>
            <div className="w-full max-w-sm">
                <p className="text-2xl font-black tracking-tight mb-1">
                    FORM <span style={{ color: 'var(--pink)' }}>.</span>
                </p>
                <p className="text-sm mb-6" style={{ color: 'var(--muted)' }}>Create your account</p>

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
                        minLength={8}
                        placeholder="Password (min. 8 characters)"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                    />
                    {error && <p className="text-xs" style={{ color: '#DC2626' }}>{error}</p>}
                    <PrimaryButton type="submit" loading={loading}>
                        {loading ? 'Creating account…' : 'Sign up'}
                    </PrimaryButton>
                </form>

                <p className="text-xs text-center mt-5" style={{ color: 'var(--muted)' }}>
                    Already have an account?{' '}
                    <a href="/login" className="font-bold" style={{ color: 'var(--pink)' }}>Log in</a>
                </p>
            </div>
        </div>
    )
}