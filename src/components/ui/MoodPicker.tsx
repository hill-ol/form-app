'use client'

import { MOOD_ICON } from '@/lib/constants'

interface MoodPickerProps {
    selected: number | null
    onSelect: (level: number) => void
}

export default function MoodPicker({ selected, onSelect}: MoodPickerProps) {
    return (
        <div className="flex gap-2">
            {MOOD_ICON.map((Icon, i) => {
                const level = i + 1
                return (
                    <button
                        key={level}
                        onClick={() => onSelect(level)}
                        className="flex-1 py-2 rounded-full flex items-center justify-center transition-all active:scale-95"
                        style={{
                            border: selected === level
                                ? '2px solid var(--pink)'
                                : '1.5px solid var(--border)',
                            background: selected === level ? 'var(--pink-light)' : 'var(--cream)',
                            cursor: 'pointer',
                            color: selected === level ? 'var(--pink)' : '#aaa',
                        }}>
                        <Icon size={18} />
                    </button>
                )
            })}
        </div>
    )
}