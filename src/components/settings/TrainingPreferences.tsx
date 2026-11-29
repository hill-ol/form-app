'use client'

import { useState, useEffect } from 'react'
import { Check } from 'lucide-react'
import PinkSlider from "@/components/ui/PinkSlider";
import { TrainingPreferencesRow } from '@/lib/dbTypes'

interface ToggleProps {
    value: boolean
    onToggle: () => void
}

function Toggle({ value, onToggle }: ToggleProps) {
    return (
        <div
            onClick={onToggle}
            className="flex items-center cursor-pointer"
            style={{
                width: '40px', height: '22px', borderRadius: '999px', padding: '3px', position: 'relative',
                background: value ? 'var(--pink)' : '#e8e0d0',
                transition: 'background 0.2s var(--motion-ease-in-out)',
            }}>
            <div style={{
                width: '16px', height: '16px', borderRadius: '50%', background: '#fff',
                transform: value ? 'translateX(18px)' : 'translateX(0)',
                transition: 'transform 0.2s var(--motion-ease-in-out)',
            }} />
        </div>
    )
}

interface Props {
    onSaved?: () => void
    initialPreferences?: TrainingPreferencesRow | null
}

export default function TrainingPreferences({ onSaved, initialPreferences }: Props) {
    const [weeklyGoal, setWeeklyGoal] = useState(initialPreferences?.weekly_goal ?? 5)
    const [restDuration, setRestDuration] = useState(initialPreferences?.rest_duration_seconds ?? 90)
    const [restTimerDefault, setRestTimerDefault] = useState(initialPreferences?.rest_timer_default ?? false)
    const [aiCoach, setAiCoach] = useState(initialPreferences?.show_ai_coach ?? true)
    const [saved, setSaved] = useState(false)
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        if (initialPreferences !== undefined) return // already have initial data from the parent
        async function load() {
            try {
                const { getPreferences } = await import('@/lib/db')
                const prefs = await getPreferences()
                if (prefs) {
                    setWeeklyGoal(prefs.weekly_goal)
                    setRestDuration(prefs.rest_duration_seconds)
                    setRestTimerDefault(prefs.rest_timer_default)
                    setAiCoach(prefs.show_ai_coach)
                }
            } catch (e) {
                console.error('Failed to load preferences:', e)
            }
        }
        load()
        // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-once load; initialPreferences is only read for its first-render value
    }, [])

    async function handleSave() {
        if (saving) return
        setSaving(true)
        try {
            const { savePreferences } = await import('@/lib/db')
            await savePreferences({
                weeklyGoal,
                restDurationSeconds: restDuration,
                restTimerDefault,
                showAiCoach: aiCoach,
            })
        } catch (e) {
            console.error('Failed to save preferences:', e)
            setSaving(false)
            return
        }
        setSaving(false)
        setSaved(true)
        onSaved?.()
        setTimeout(() => setSaved(false), 1500)
    }

    return (
        <div className="rounded-2xl overflow-hidden mb-4"
             style={{ border: '0.5px solid var(--border)' }}>
            <div className="px-4 py-3 flex justify-between items-center"
                 style={{ background: '#fff', borderBottom: '0.5px solid var(--border)' }}>
                <div>
                    <p className="font-black" style={{ fontSize: '14px' }}>Training preferences</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                        Customize your workout experience
                    </p>
                </div>
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="font-bold rounded-full transition-all active:scale-95"
                    style={{
                        padding: '6px 14px', fontSize: '11px', border: 'none',
                        cursor: saving ? 'default' : 'pointer',
                        opacity: saving ? 0.6 : 1,
                        background: saved ? '#D1FAE5' : 'var(--pink)',
                        color: saved ? '#065F46' : '#fff',
                        display: 'inline-flex', alignItems: 'center', gap: '4px',
                    }}>
                    {saved ? <>Saved <Check size={12} /></> : 'Save'}
                </button>
            </div>

            <div style={{ background: '#fff' }}>
                <div className="px-4 py-3" style={{ borderBottom: '0.5px solid #f5f0e8' }}>
                    <div className="flex justify-between items-center mb-2">
                        <div>
                            <p className="font-semibold" style={{ fontSize: '13px' }}>Weekly workout goal</p>
                            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                                Target sessions per week
                            </p>
                        </div>
                        <span className="font-black"
                              style={{ fontSize: '20px', color: 'var(--pink)', minWidth: '32px', textAlign: 'right' }}>
              {weeklyGoal}
            </span>
                    </div>
                    <PinkSlider min={1} max={7} step={1} value={weeklyGoal} onChange={v => setWeeklyGoal(Math.round(v))} />
                    <div className="flex justify-between mt-1">
                        {[1,2,3,4,5,6,7].map(n => (
                            <span key={n} style={{
                                fontSize: '9px', fontWeight: 700,
                                color: weeklyGoal === n ? 'var(--pink)' : '#ccc',
                            }}>{n}</span>
                        ))}
                    </div>
                </div>

                <div className="px-4 py-3" style={{ borderBottom: '0.5px solid #f5f0e8' }}>
                    <div className="flex justify-between items-center mb-2">
                        <div>
                            <p className="font-semibold" style={{ fontSize: '13px' }}>Default rest duration</p>
                            <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                                Seconds between sets
                            </p>
                        </div>
                        <span className="font-black"
                              style={{ fontSize: '20px', color: 'var(--pink)', minWidth: '52px', textAlign: 'right' }}>
              {restDuration}s
            </span>
                    </div>
                    <PinkSlider min={30} max={180} step={15} value={restDuration} onChange={v => setRestDuration(Math.round(v))} />
                    <div className="flex justify-between mt-1">
                        <span style={{ fontSize: '9px', color: '#ccc' }}>30s</span>
                        <span style={{ fontSize: '9px', color: '#ccc' }}>3 min</span>
                    </div>
                </div>

                <div className="flex items-center justify-between px-4 py-3"
                     style={{ borderBottom: '0.5px solid #f5f0e8' }}>
                    <div>
                        <p className="font-semibold" style={{ fontSize: '13px' }}>Rest timer on by default</p>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                            Auto-start rest timer after each set
                        </p>
                    </div>
                    <Toggle value={restTimerDefault} onToggle={() => setRestTimerDefault(v => !v)} />
                </div>

                <div className="flex items-center justify-between px-4 py-3">
                    <div>
                        <p className="font-semibold" style={{ fontSize: '13px' }}>Show AI coach card</p>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--muted)' }}>
                            Daily insights on dashboard and logger
                        </p>
                    </div>
                    <Toggle value={aiCoach} onToggle={() => setAiCoach(v => !v)} />
                </div>
            </div>
        </div>
    )
}