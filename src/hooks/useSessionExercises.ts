'use client'

import { useEffect, useState, useRef, MutableRefObject } from 'react'
import { ActiveExercise } from '@/lib/sessionUtils'
import {
    buildExercisesForDayType,
    buildExercisesFromDayTypeTemplates,
    buildExercisesFromLastSession,
} from '@/lib/exerciseLoading'
import { DayTypeExercise, ExerciseLibraryRow, WorkoutSessionWithExercises } from '@/lib/dbTypes'

interface SavedSession {
    screen: 'pre' | 'active' | 'done'
    dayType: string
    exercises: ActiveExercise[]
}

export interface InitialSessionExercisesData {
    dayType: string
    last: WorkoutSessionWithExercises | null
    progressionSuggestions: Record<string, number>
    dayTypeTemplates: DayTypeExercise[]
    customExercises: ExerciseLibraryRow[]
}

function pickExercises(
    dayType: string,
    last: WorkoutSessionWithExercises | null,
    progressionSuggestions: Record<string, number>,
    dayTemplatesAll: DayTypeExercise[],
    dbRows: ExerciseLibraryRow[]
): ActiveExercise[] {
    if (!last?.exercise_logs?.length) {
        const dayTemplates = dayTemplatesAll.filter(t => t.day_type === dayType)
        if (dayTemplates.length > 0) {
            return buildExercisesFromDayTypeTemplates(dayTemplates, dbRows)
        }
        return buildExercisesForDayType(dayType)
    }
    return buildExercisesFromLastSession(last.exercise_logs, progressionSuggestions)
}

export function useSessionExercises(
    selectedDayType: string,
    savedRef: MutableRefObject<SavedSession | null>,
    setExercises: (updater: ActiveExercise[] | ((prev: ActiveExercise[]) => ActiveExercise[])) => void,
    initial?: InitialSessionExercisesData
) {
    // Starts true unconditionally
    const [exercisesLoading, setExercisesLoading] = useState(true)
    const [lastDurationSeconds, setLastDurationSeconds] = useState<number | null>(null)
    const usedInitialRef = useRef(false)

    useEffect(() => {
        // exercisesLoading is only ever read by the 'pre' screen
        if (savedRef.current?.screen === 'active') {
            setExercisesLoading(false)
            return
        }

        if (initial && !usedInitialRef.current && selectedDayType === initial.dayType) {
            usedInitialRef.current = true
            setLastDurationSeconds(initial.last?.duration_seconds ?? null)
            setExercises(pickExercises(selectedDayType, initial.last, initial.progressionSuggestions, initial.dayTypeTemplates, initial.customExercises))
            setExercisesLoading(false)
            // Dev-only: React Strict Mode runs this effect twice on mount
            // (setup -> cleanup -> setup again) to catch missing cleanup. Reset
            // the guard so the second pass also finds initial data available
            // instead of falling through to a real fetch. In production this
            // never fires twice, so this is a no-op there either way.
            return () => { usedInitialRef.current = false }
        }

        let cancelled = false

        async function loadRealExercises() {
            try {
                const { getLastSessionByDayType, getProgressionSuggestions } = await import('@/lib/db')
                const [last, progressionSuggestions] = await Promise.all([
                    getLastSessionByDayType(selectedDayType),
                    getProgressionSuggestions(),
                ])
                if (cancelled) return

                let dayTemplatesAll: DayTypeExercise[] = []
                let dbRows: ExerciseLibraryRow[] = []
                if (!last?.exercise_logs?.length) {
                    const { getDayTypeTemplates, getCustomExercises } = await import('@/lib/db')
                    ;[dayTemplatesAll, dbRows] = await Promise.all([getDayTypeTemplates(), getCustomExercises()])
                    if (cancelled) return
                }

                setLastDurationSeconds(last?.duration_seconds ?? null)
                setExercises(pickExercises(selectedDayType, last, progressionSuggestions, dayTemplatesAll, dbRows))
            } catch (e) {
                console.error('Failed to load real exercises:', e)
                if (!cancelled) {
                    setLastDurationSeconds(null)
                    setExercises(buildExercisesForDayType(selectedDayType))
                }
            } finally {
                if (!cancelled) setExercisesLoading(false)
            }
        }

        loadRealExercises()
        return () => { cancelled = true }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedDayType])

    return { exercisesLoading, lastDurationSeconds }
}