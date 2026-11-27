'use client'

import { Dumbbell } from 'lucide-react'
import { WorkoutSession } from '@/types'
import { WORKOUT_ICON } from '@/lib/calendarUtils'
import { DAY_ICON } from '@/lib/constants'

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

interface Props {
    sessions: (WorkoutSession | null)[]
}

export default function WeekCalendar({ sessions }: Props) {
    const todayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1

    return (
        <div>
            <p className="text-xs font-bold uppercase tracking-widest mb-2"
               style={{ color: 'var(--muted)' }}>
                This week
            </p>
            <div className="grid grid-cols-7 gap-1">
                {sessions.map((session, i) => {
                    const Icon = session
                        ? (WORKOUT_ICON[session.type] ?? DAY_ICON[session.dayType] ?? Dumbbell)
                        : null
                    return (
                        <div
                            key={i}
                            className="flex flex-col items-center gap-1 py-2 rounded-xl"
                            style={i === todayIndex ? { background: 'var(--pink)' } : {}}>
                            <span className="flex items-center justify-center" style={{ height: '16px' }}>{Icon ? <Icon size={16} /> : '·'}</span>
                            <span className="font-bold" style={{
                                fontSize: '9px',
                                color: i === todayIndex ? '#fff' : 'var(--muted)',
                                opacity: !session && i !== todayIndex ? 0.4 : 1,
                            }}>
                {DAYS[i]}
              </span>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}