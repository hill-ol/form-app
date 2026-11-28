'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { useKeyboardAvoid } from '@/hooks/useKeyboardAvoid'
import { useCoachInsight } from '@/hooks/useCoachInsight'
import { useDragReorder } from '@/hooks/useDragReorder'
import { useSessionExercises } from '@/hooks/useSessionExercises'
import { Exercise } from '@/types'
import { ActiveExercise, createExercise } from '@/lib/sessionUtils'
import FinishSummary from '@/components/logger/FinishSummary'
import PreSessionScreen from '@/components/logger/PreSessionScreen'
import ActiveSessionScreen from '@/components/logger/ActiveSessionScreen'
import { Dumbbell } from 'lucide-react'
import { DAY_ICON, DAY_LABEL, SESSION_STORAGE_KEY, SESSION_START_STORAGE_KEY } from '@/lib/constants'

type Screen = 'pre' | 'active' | 'done'

function loadSavedSession(): { screen: Screen; dayType: string; exercises: ActiveExercise[] } | null {
    try {
        const raw = sessionStorage.getItem(SESSION_STORAGE_KEY)
        if (!raw) return null
        return JSON.parse(raw)
    } catch { return null }
}

function saveSession(screen: Screen, dayType: string, exercises: ActiveExercise[]) {
    if (screen === 'done') {
        sessionStorage.removeItem(SESSION_STORAGE_KEY)
    } else {
        sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ screen, dayType, exercises }))
    }
}

export default function LogPage() {
    const savedRef = useRef<{ screen: Screen; dayType: string; exercises: ActiveExercise[] } | null>(null)

    const [screen, setScreenState] = useState<Screen>('pre')
    const [selectedDayType, setSelectedDayType] = useState<string>('push')
    const [exercises, setExercisesState] = useState<ActiveExercise[]>([])
    const [showAddSheet, setShowAddSheet] = useState(false)
    const [restTimerOn, setRestTimerOn] = useState(false)
    const [restActive, setRestActive] = useState(false)
    const [restKey, setRestKey] = useState(0)
    const [restDuration, setRestDuration] = useState(90)
    const [startTime, setStartTime] = useState<number>(0)
    const [estimatedDuration, setEstimatedDuration] = useState('45–60 min')
    const [quickMode, setQuickMode] = useState(false)
    const [focusMode, setFocusMode] = useState(false)
    const [sessionMood, setSessionMood] = useState<number | undefined>(undefined)
    const [finishedDuration, setFinishedDuration] = useState(0)

    useKeyboardAvoid()

    // Use refs so closure-based setters always see the latest values, even
    // when called from a stale closure (e.g. useDragReorder's document-level
    // touch listeners, which don't get remade every render)
    const screenRef = useRef(screen)
    const dayTypeRef = useRef(selectedDayType)
    useEffect(() => {
        screenRef.current = screen
        dayTypeRef.current = selectedDayType
    })

    // Runs once, client-only, after hydration — reading sessionStorage during
    // the initial render (even guarded by `typeof window`) gives SSR and the
    // first client render different output, which is a hydration mismatch.
    // This corrects state right after mount instead, which is just a normal
    // re-render. savedRef is populated here, before useSessionExercises's own
    // effect runs (hooks' effects fire in declaration order within a commit),
    // so that hook still sees the resumed session in time to skip its fetch.
    useEffect(() => {
        const saved = loadSavedSession()
        savedRef.current = saved
        if (saved) {
            // Intentional: this *is* the hydration-safe way to apply sessionStorage
            // state — it can only be read client-side, so correcting React state
            // from it necessarily means a post-mount effect + setState, not a
            // render-time computation.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setScreenState(saved.screen)
            setSelectedDayType(saved.dayType)
            setExercisesState(saved.exercises)
        }
    }, [])

    async function finishSession() {
        try {
            const { getTodayCheckin } = await import('@/lib/db')
            const mood = await getTodayCheckin()
            setSessionMood(mood ?? undefined)
        } catch {
            // no today's checkin available, FinishSummary just saves with no mood
        }
        const savedStart = parseInt(sessionStorage.getItem(SESSION_START_STORAGE_KEY) ?? '0')
        const rawStart = startTime || savedStart
        // Guard against both being 0 (sessionStorage cleared mid-session)
        setFinishedDuration(rawStart > 0 ? Math.floor((Date.now() - rawStart) / 1000) : 0)
        sessionStorage.removeItem(SESSION_START_STORAGE_KEY)
        sessionStorage.removeItem(SESSION_STORAGE_KEY)
        setScreenState('done')
    }

    function setExercises(updater: ActiveExercise[] | ((prev: ActiveExercise[]) => ActiveExercise[])) {
        setExercisesState(prev => {
            const next = typeof updater === 'function' ? updater(prev) : updater
            saveSession(screenRef.current, dayTypeRef.current, next)
            return next
        })
    }

    const dayLabel = DAY_LABEL[selectedDayType] ?? 'Workout'
    const DayIcon = DAY_ICON[selectedDayType] ?? Dumbbell

    const { coachInsight, coachLoading, fetchCoachInsight, resetCoachInsight } = useCoachInsight(dayLabel)
    const { draggingIdx, hoverIdx, cardRefs, ghostRef, dragInitialRef, startDrag } = useDragReorder(setExercises)
    const { exercisesLoading } = useSessionExercises(selectedDayType, savedRef, setExercises)

    useEffect(() => {
        const resuming = savedRef.current?.screen === 'active'
        async function loadPreferences() {
            try {
                const { getPreferences, getWeeklyTemplate } = await import('@/lib/db')
                const [prefs, tmpl] = await Promise.all([getPreferences(), getWeeklyTemplate()])
                if (prefs) {
                    setRestDuration(prefs.rest_duration_seconds ?? 90)
                    setRestTimerOn(prefs.rest_timer_default ?? false)
                }
                if (!resuming && tmpl?.length) {
                    const todayDow = new Date().getDay()
                    const todayEntry = tmpl.find(t => t.dayOfWeek === todayDow)
                    if (todayEntry?.dayType) setSelectedDayType(todayEntry.dayType)
                }
            } catch { /* keep defaults */ }
        }
        loadPreferences()
    }, [])

    useEffect(() => {
        if (startTime > 0) {
            sessionStorage.setItem(SESSION_START_STORAGE_KEY, String(startTime))
        }
    }, [startTime])

    useEffect(() => {
        if (savedRef.current?.screen === 'active') return
        async function loadDuration() {
            try {
                const { getLastSessionByDayType } = await import('@/lib/db')
                const last = await getLastSessionByDayType(selectedDayType)
                if (last?.duration_seconds) {
                    const mins = Math.floor(last.duration_seconds / 60)
                    const rounded = Math.round(mins / 5) * 5
                    setEstimatedDuration(`~${rounded} min`)
                } else {
                    setEstimatedDuration('45–60 min')
                }
            } catch {
                setEstimatedDuration('45–60 min')
            }
        }
        loadDuration()
    }, [selectedDayType])

    function selectDayType(dayType: string) {
        setSelectedDayType(dayType)
        resetCoachInsight()
        saveSession(screen, dayType, exercises)
    }

    function startSession() {
        const now = Date.now()
        setStartTime(now)
        sessionStorage.setItem(SESSION_START_STORAGE_KEY, String(now))
        setScreenState('active')
        if (quickMode) {
            setExercisesState(prev => {
                const trimmed = prev.slice(0, 3).map(ex => ({ ...ex, sets: ex.sets.slice(0, 2) }))
                saveSession('active', selectedDayType, trimmed)
                return trimmed
            })
        } else {
            saveSession('active', selectedDayType, exercises)
        }
    }

    function updateExercise(index: number, updated: ActiveExercise) {
        setExercises(prev => prev.map((ex, i) => i === index ? updated : ex))
    }

    function removeExercise(index: number) {
        setExercises(prev => prev.filter((_, i) => i !== index))
    }

    function moveExercise(index: number, direction: 'up' | 'down') {
        setExercises(prev => {
            const next = [...prev]
            const target = direction === 'up' ? index - 1 : index + 1
            if (target < 0 || target >= next.length) return prev
            ;[next[index], next[target]] = [next[target], next[index]]
            return next
        })
    }

    function addExercise(ex: Exercise) {
        setExercises(prev => [...prev, createExercise(
            ex.id, ex.name, ex.primaryMuscle,
            ex.equipment[0] ?? 'bodyweight',
            ex.currentWeight,
            selectedDayType,
            ex.exerciseType as ActiveExercise['exerciseType'] | undefined,
        )])
    }

    const handleSetComplete = useCallback(() => {
        if (restTimerOn) {
            setRestActive(true)
            // Bump the key so a set completed mid-rest restarts the countdown
            // from the full duration instead of continuing from wherever it was.
            setRestKey(k => k + 1)
        }
    }, [restTimerOn])

    function handleToggleTimer() {
        setRestTimerOn(prev => {
            if (prev) setRestActive(false)
            return !prev
        })
    }

    if (screen === 'done') {
        return (
            <FinishSummary
                exercises={exercises}
                duration={finishedDuration}
                dayName={dayLabel}
                dayType={selectedDayType}
                mood={sessionMood}
            />
        )
    }

    if (screen === 'active') {
        return (
            <ActiveSessionScreen
                dayLabel={dayLabel}
                DayIcon={DayIcon}
                restTimerOn={restTimerOn}
                onToggleTimer={handleToggleTimer}
                onFinish={finishSession}
                restActive={restActive}
                restKey={restKey}
                restDuration={restDuration}
                onRestEnd={() => setRestActive(false)}
                exercises={exercises}
                draggingIdx={draggingIdx}
                hoverIdx={hoverIdx}
                dragInitialRef={dragInitialRef}
                cardRefs={cardRefs}
                ghostRef={ghostRef}
                onDragStart={startDrag}
                onUpdateExercise={updateExercise}
                onRemoveExercise={removeExercise}
                onSetComplete={handleSetComplete}
                onMoveExercise={moveExercise}
                onAddExerciseClick={() => setShowAddSheet(true)}
                focusMode={focusMode}
                onOpenFocusMode={() => setFocusMode(true)}
                onCloseFocusMode={() => setFocusMode(false)}
                showAddSheet={showAddSheet}
                selectedDayType={selectedDayType}
                onAddExercise={addExercise}
                onCloseAddSheet={() => setShowAddSheet(false)}
            />
        )
    }

    return (
        <PreSessionScreen
            dayLabel={dayLabel}
            DayIcon={DayIcon}
            selectedDayType={selectedDayType}
            exercises={exercises}
            exercisesLoading={exercisesLoading}
            estimatedDuration={estimatedDuration}
            quickMode={quickMode}
            onToggleQuickMode={() => setQuickMode(q => !q)}
            coachInsight={coachInsight}
            coachLoading={coachLoading}
            onFetchCoachInsight={fetchCoachInsight}
            onSelectDayType={selectDayType}
            onStartSession={startSession}
        />
    )
}
