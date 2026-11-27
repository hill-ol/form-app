'use client'

import { useEffect, useState } from 'react'
import { LucideIcon, Maximize, Timer } from 'lucide-react'
import { SESSION_START_STORAGE_KEY } from '@/lib/constants'

interface Props {
    dayName: string
    DayIcon?: LucideIcon
    restTimerOn: boolean
    onToggleTimer: () => void
    onFinish: () => void
    onFocus?: () => void
}

export default function SessionHeader({ dayName, DayIcon, restTimerOn, onToggleTimer, onFinish, onFocus }: Props) {
    const [elapsed, setElapsed] = useState(() => {
        const start = parseInt(sessionStorage.getItem(SESSION_START_STORAGE_KEY) ?? '0')
        return start > 0 ? Math.floor((Date.now() - start) / 1000) : 0
    })

    useEffect(() => {
        const t = setInterval(() => setElapsed(e => e + 1), 1000)
        return () => clearInterval(t)
    }, [])

    const mins = Math.floor(elapsed / 60)
    const secs = elapsed % 60
    const display = `${mins}:${secs.toString().padStart(2, '0')}`

    return (
        <div style={{ background: 'var(--pink)', padding: '14px 16px 12px' }}>
            <div className="flex justify-between items-start mb-2">
                <div>
                    <p className="text-xs font-bold uppercase tracking-widest"
                       style={{ color: 'rgba(255,255,255,0.7)', fontSize: '10px' }}>
                        Active session
                    </p>
                    <p className="text-xl font-black flex items-center gap-1.5" style={{ color: '#fff', letterSpacing: '-0.02em' }}>
                        {dayName}
                        {DayIcon && <DayIcon size={18} />}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {onFocus && (
                        <button
                            onClick={onFocus}
                            className="flex items-center justify-center rounded-full transition-all active:scale-95"
                            style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', border: 'none', cursor: 'pointer', width: '32px', height: '32px' }}>
                            <Maximize size={16} />
                        </button>
                    )}
                    <button
                        onClick={() => {
                            import('@/lib/haptics').then(({ haptics }) => haptics.sessionComplete())
                            onFinish()
                        }}
                        className="text-xs font-black uppercase tracking-wider rounded-full px-4 py-2 transition-all active:scale-95"
                        style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', cursor: 'pointer' }}>
                        Finish
                    </button>
                </div>
            </div>

            <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                    <Timer size={14} style={{ color: '#fff' }} />
                    <span className="font-black" style={{ color: '#fff', fontSize: '14px' }}>{display}</span>
                </div>
                <div style={{ width: '1px', height: '14px', background: 'rgba(255,255,255,0.3)' }} />
                <div className="flex items-center gap-2">
                    <span className="text-xs" style={{ color: 'rgba(255,255,255,0.8)' }}>Rest timer</span>
                    <div
                        onClick={onToggleTimer}
                        style={{
                            width: '36px',
                            height: '20px',
                            borderRadius: '999px',
                            position: 'relative',
                            background: restTimerOn ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.3)',
                            padding: '2px',
                            cursor: 'pointer',
                            transition: 'background 0.25s var(--motion-ease-in-out)',
                        }}>
                        <div style={{
                            width: '16px',
                            height: '16px',
                            borderRadius: '50%',
                            background: restTimerOn ? 'var(--pink)' : '#fff',
                            transform: restTimerOn ? 'translateX(16px)' : 'translateX(0)',
                            transition: 'transform 0.25s var(--motion-ease-in-out), background-color 0.25s var(--motion-ease-in-out)',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                        }} />
                    </div>
                </div>
            </div>
        </div>
    )
}