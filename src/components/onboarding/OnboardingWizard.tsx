'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import WeeklyTemplateEditor from '@/components/settings/WeeklyTemplateEditor'
import DayTypeTemplateEditor from '@/components/settings/DayTypeTemplateEditor'
import TrainingPreferences from '@/components/settings/TrainingPreferences'
import PrimaryButton from '@/components/ui/PrimaryButton'

type Step = 'welcome' | 'schedule' | 'templates' | 'preferences' | 'done'

const STEP_ORDER: Step[] = ['welcome', 'schedule', 'templates', 'preferences', 'done']

export default function OnboardingWizard() {
    const router = useRouter()
    const [step, setStep] = useState<Step>('welcome')
    const stepIndex = STEP_ORDER.indexOf(step)

    function goNext() {
        const next = STEP_ORDER[stepIndex + 1]
        if (next) setStep(next)
    }

    return (
        <div className="min-h-screen flex flex-col items-center justify-center px-6 py-10" style={{ backgroundColor: 'var(--cream)' }}>
            <div className="w-full max-w-sm">
                <div className="flex justify-center gap-1.5 mb-8">
                    {STEP_ORDER.map((s, i) => (
                        <div key={s} className="rounded-full" style={{
                            width: i === stepIndex ? '20px' : '6px', height: '6px',
                            background: i <= stepIndex ? 'var(--pink)' : 'var(--border)',
                            transition: 'all 0.2s var(--motion-ease-in-out)',
                        }} />
                    ))}
                </div>

                {step === 'welcome' && (
                    <div className="text-center">
                        <p className="text-2xl font-black tracking-tight mb-3">Welcome to FORM.</p>
                        <p className="text-sm mb-8" style={{ color: 'var(--muted)' }}>
                            Let&apos;s get your weekly schedule and preferences set up — takes less than a minute.
                        </p>
                        <PrimaryButton onClick={goNext}>Get started</PrimaryButton>
                    </div>
                )}

                {step === 'schedule' && (
                    <div>
                        <p className="text-lg font-black tracking-tight mb-1">Your weekly schedule</p>
                        <p className="text-xs mb-4" style={{ color: 'var(--muted)' }}>
                            Tap a day to set its type, then hit Save below.
                        </p>
                        <WeeklyTemplateEditor />
                        <PrimaryButton onClick={goNext}>Continue</PrimaryButton>
                    </div>
                )}

                {step === 'templates' && (
                    <div>
                        <p className="text-lg font-black tracking-tight mb-1">Your workout templates</p>
                        <p className="text-xs mb-4" style={{ color: 'var(--muted)' }}>
                            Set default exercises for each day type — you can always change these later in Settings.
                        </p>
                        <DayTypeTemplateEditor />
                        <PrimaryButton onClick={goNext}>Continue</PrimaryButton>
                    </div>
                )}

                {step === 'preferences' && (
                    <div>
                        <p className="text-lg font-black tracking-tight mb-1">Your preferences</p>
                        <p className="text-xs mb-4" style={{ color: 'var(--muted)' }}>
                            Tap Save below to finish setup.
                        </p>
                        <TrainingPreferences onSaved={goNext} />
                        <p className="text-xs text-center mt-3" style={{ color: 'var(--muted)' }}>
                            Tap <span className="font-bold">Save</span> above to continue
                        </p>
                    </div>
                )}

                {step === 'done' && (
                    <div className="text-center">
                        <p className="text-2xl font-black tracking-tight mb-3">You&apos;re all set!</p>
                        <p className="text-sm mb-8" style={{ color: 'var(--muted)' }}>
                            Time to log your first workout.
                        </p>
                        <PrimaryButton onClick={() => router.push('/')}>Go to dashboard</PrimaryButton>
                    </div>
                )}
            </div>
        </div>
    )
}
