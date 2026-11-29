'use client'

import { useCallback, useEffect, useRef } from 'react'

interface PinkSliderProps {
    min: number
    max: number
    step: number
    value: number
    onChange: (v: number) => void
    className?: string
}

export default function PinkSlider({
    min,
    max,
    step,
    value,
    onChange,
    className = 'w-full',
}: PinkSliderProps) {
    const ref = useRef<HTMLInputElement>(null)

    const updateTrack = useCallback((v: number) => {
        if (!ref.current) return
        const pct = ((v - min) / (max - min)) * 100
        ref.current.style.background = `linear-gradient(to right, #E8417A ${pct}%, #f0e8da ${pct}%)`
    }, [min, max])

    useEffect(() => { updateTrack(value) }, [value, updateTrack])

    return (
        <input
            ref={ref}
            type="range"
            min={min} max={max} step={step}
            value={value}
            onChange={e => {
                const v = parseFloat(e.target.value)
                onChange(v)
                updateTrack(v)
            }}
            className={className}
        />
    )
}