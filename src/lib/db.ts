'use server'

import { getClient } from './supabase'
import { DayTemplate } from '@/types'
import { ActiveExercise } from './sessionUtils'
import { localDateString, parseLocalDate } from './dateUtils'
import { EXERCISE_LIBRARY } from './placeholder'
import { suggestNextWeight, ExerciseSessionPoint } from './progressionUtils'
import {
    WorkoutSessionRow,
    WorkoutSessionWithExercises,
    ExerciseLogWithSession,
    SleepLogRow,
    ExerciseLogWithSessionDate,
    TrainingPreferencesRow,
    ExerciseLibraryRow,
    DayOverrideRow,
    DayTypeExercise,
} from './dbTypes'

export async function logSleep(date: string, hours: number, mood: number) {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('sleep_logs')
        .upsert({ date, hours, mood }, { onConflict: 'user_id,date' })
        .select()
        .single()
    if (error) throw error
    return data as SleepLogRow
}

export async function getSleepLogs(limit = 30): Promise<SleepLogRow[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('sleep_logs')
        .select('*')
        .order('date', { ascending: false })
        .limit(limit)
    if (error) throw error
    return (data ?? []) as SleepLogRow[]
}

export async function getLastSleep(): Promise<SleepLogRow | null> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('sleep_logs')
        .select('*')
        .order('date', { ascending: false })
        .limit(1)
        .maybeSingle()
    if (error) return null
    return data as SleepLogRow
}

export async function saveSession(
    session: {
        date: string
        dayType: string
        workoutType: string
        name: string
        durationSeconds: number
        mood?: number
        sleepHours?: number
        notes?: string
    },
    exercises: ActiveExercise[]
) {
    const supabase = await getClient()
    const { data, error } = await supabase.rpc('save_session_with_exercises', {
        p_session: {
            date: session.date,
            day_type: session.dayType,
            workout_type: session.workoutType,
            name: session.name,
            duration_seconds: session.durationSeconds,
            mood: session.mood ?? null,
            sleep_hours: session.sleepHours ?? null,
            notes: session.notes ?? null,
        },
        p_exercises: exercises.map(ex => ({
            exercise_id: ex.exerciseId,
            exercise_name: ex.exerciseName,
            muscle_group: ex.muscleGroup,
            equipment: ex.equipment,
            exercise_type: ex.exerciseType,
            sets: ex.sets.map(s => ({
                completed: !!s.completed,
                reps: s.reps ? parseInt(s.reps) : null,
                weight_lbs: s.weight && s.weight !== 'BW' ? parseFloat(s.weight) : null,
                duration_seconds: s.duration
                    ? s.duration.includes(':')
                        ? (parseInt(s.duration.split(':')[0]) || 0) * 60 + (parseInt(s.duration.split(':')[1]) || 0)
                        : parseInt(s.duration) * 60
                    : null,
                distance: s.distance ? parseFloat(s.distance) : null,
            })),
        })),
    })

    if (error) throw error
    return data as WorkoutSessionRow
}

export async function updateSessionNotes(sessionId: string, notes: string): Promise<void> {
    const supabase = await getClient()
    const { error } = await supabase.from('workout_sessions').update({ notes }).eq('id', sessionId)
    if (error) throw error
}

export async function getAllSessionsForExport(): Promise<WorkoutSessionWithExercises[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('workout_sessions')
        .select(`
      *,
      exercise_logs (
        *,
        set_logs (*)
      )
    `)
        .order('date', { ascending: false })
        .limit(5000) // safety cap (~19 years at 5 sessions/week) -- never expected to bind
    if (error) throw error
    return ((data ?? []) as WorkoutSessionWithExercises[])
        .sort((a, b) => a.date.localeCompare(b.date))
}

export async function getRecentSessions(limit = 10): Promise<WorkoutSessionWithExercises[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('workout_sessions')
        .select(`
      *,
      exercise_logs (
        *,
        set_logs (*)
      )
    `)
        .order('date', { ascending: false })
        .limit(limit)
    if (error) throw error
    return (data ?? []) as WorkoutSessionWithExercises[]
}

export async function getSessionsForMonth(
    year: number,
    month: number
): Promise<Pick<WorkoutSessionRow, 'id' | 'date' | 'day_type' | 'workout_type' | 'name' | 'duration_seconds' | 'mood'>[]> {
    const supabase = await getClient()
    const start = `${year}-${String(month + 1).padStart(2, '0')}-01`
    const lastDay = new Date(year, month + 1, 0).getDate()
    const end = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
    const { data, error } = await supabase
        .from('workout_sessions')
        .select('id, date, day_type, workout_type, name, duration_seconds, mood')
        .gte('date', start)
        .lte('date', end)
        .order('date', { ascending: true })
    if (error) throw error
    return data ?? []
}

export async function getExerciseHistory(
    exerciseId: string,
    limit = 20
): Promise<ExerciseLogWithSession[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('exercise_logs')
        .select(`
      *,
      workout_sessions!inner(date, mood, sleep_hours),
      set_logs(*)
    `)
        .eq('exercise_id', exerciseId)
        .order('created_at', { ascending: false })
        .limit(limit)
    if (error) throw error
    return (data ?? []) as ExerciseLogWithSession[]
}

export async function getCurrentStreak(): Promise<number> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('workout_sessions')
        .select('date')
        .order('date', { ascending: false })
        .limit(90)
    if (error) throw error

    // Deduplicate dates (multiple sessions same day = 1 day)
    const uniqueDates = [...new Set(
        (data ?? []).map((d: { date: string }) => d.date.split('T')[0])
    )].sort((a, b) => b.localeCompare(a))

    if (uniqueDates.length === 0) return 0

    const today = localDateString()
    const yesterdayDate = new Date()
    yesterdayDate.setDate(yesterdayDate.getDate() - 1)
    const yesterday = localDateString(yesterdayDate)

    // Streak must start today or yesterday (otherwise it's broken)
    if (uniqueDates[0] !== today && uniqueDates[0] !== yesterday) return 0

    let streak = 1
    for (let i = 1; i < uniqueDates.length; i++) {
        const prev = parseLocalDate(uniqueDates[i - 1])
        const curr = parseLocalDate(uniqueDates[i])
        const diff = Math.round((prev.getTime() - curr.getTime()) / 864e5)
        if (diff === 1) {
            streak++
        } else {
            break
        }
    }
    return streak
}

export async function getWeeklyTemplate(): Promise<DayTemplate[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('weekly_template')
        .select('*')
        .order('day_of_week', { ascending: true })
    if (error) throw error
    return (data ?? []).map((row: {
        day_of_week: number
        day_type: string
        workout_type: string
        label: string
    }) => ({
        dayOfWeek: row.day_of_week as DayTemplate['dayOfWeek'],
        dayType: row.day_type as DayTemplate['dayType'],
        workoutType: row.workout_type as DayTemplate['workoutType'],
        label: row.label,
    }))
}

export async function saveWeeklyTemplate(template: DayTemplate[]) {
    const supabase = await getClient()
    const rows = template.map(t => ({
        day_of_week: t.dayOfWeek,
        day_type: t.dayType,
        workout_type: t.workoutType,
        label: t.label,
        updated_at: new Date().toISOString(),
    }))
    const { error } = await supabase
        .from('weekly_template')
        .upsert(rows, { onConflict: 'user_id,day_of_week' })
    if (error) throw error
}

export async function getPreferences(): Promise<TrainingPreferencesRow | null> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('training_preferences')
        .select('*')
        .limit(1)
        .maybeSingle()
    if (error) return null
    return data as TrainingPreferencesRow
}

export async function saveDailyCheckin(date: string, energyLevel: number) {
    const supabase = await getClient()
    const { error } = await supabase
        .from('daily_checkins')
        .upsert({ date, energy_level: energyLevel }, { onConflict: 'user_id,date' })
    if (error) throw error
}

export async function getCheckinForDate(date: string): Promise<number | null> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('daily_checkins')
        .select('energy_level')
        .eq('date', date)
        .maybeSingle()
    if (error) throw error
    return data?.energy_level ?? null
}

export async function getTodayCheckin(): Promise<number | null> {
    return getCheckinForDate(localDateString())
}

export async function getTodayInsight(): Promise<string | null> {
    const supabase = await getClient()
    const today = localDateString()
    const { data, error } = await supabase
        .from('daily_checkins')
        .select('coach_insight')
        .eq('date', today)
        .maybeSingle()
    if (error) throw error
    return data?.coach_insight ?? null
}

export async function saveDailyInsight(insight: string) {
    const supabase = await getClient()
    const today = localDateString()
    const { error } = await supabase
        .from('daily_checkins')
        .upsert({ date: today, coach_insight: insight }, { onConflict: 'user_id,date' })
    if (error) throw error
}

export async function saveStressFlag(date: string, stressed: boolean) {
    const supabase = await getClient()
    const { error } = await supabase
        .from('daily_checkins')
        .upsert({ date, stress_flag: stressed }, { onConflict: 'user_id,date' })
    if (error) throw error
}

export async function getTodayStressFlag(): Promise<boolean> {
    const supabase = await getClient()
    const today = localDateString()
    const { data, error } = await supabase
        .from('daily_checkins')
        .select('stress_flag')
        .eq('date', today)
        .maybeSingle()
    if (error) throw error
    return data?.stress_flag ?? false
}

export async function savePreferences(prefs: {
    weeklyGoal: number
    restDurationSeconds: number
    restTimerDefault: boolean
    showAiCoach: boolean
    periodStartDate?: string
    cycleLengthDays?: number
}) {
    const supabase = await getClient()
    const { data: existing } = await supabase
        .from('training_preferences')
        .select('id')
        .limit(1)
        .maybeSingle()

    const payload: Record<string, unknown> = {
        weekly_goal: prefs.weeklyGoal,
        rest_duration_seconds: prefs.restDurationSeconds,
        rest_timer_default: prefs.restTimerDefault,
        show_ai_coach: prefs.showAiCoach,
        updated_at: new Date().toISOString(),
    }
    if (prefs.periodStartDate !== undefined) payload.period_start_date = prefs.periodStartDate
    if (prefs.cycleLengthDays !== undefined) payload.cycle_length_days = prefs.cycleLengthDays

    if (existing?.id) {
        const { error } = await supabase
            .from('training_preferences')
            .update(payload)
            .eq('id', existing.id)
        if (error) throw error
    } else {
        const { error } = await supabase
            .from('training_preferences')
            .insert(payload)
        if (error) throw error
    }
}

export async function saveExerciseToLibrary(ex: {
    id: string
    name: string
    dayTypes: string[]
    muscleGroups: string[]
    primaryMuscle: string
    equipment: string[]
    movementType: string
    currentWeight?: string
    exerciseType?: string
    notes?: string
    isCustom?: boolean
}) {
    const supabase = await getClient()
    const { error } = await supabase
        .from('exercise_library')
        .upsert({
            id: ex.id,
            name: ex.name,
            day_types: ex.dayTypes,
            muscle_groups: ex.muscleGroups,
            primary_muscle: ex.primaryMuscle,
            equipment: ex.equipment,
            movement_type: ex.movementType,
            current_weight: ex.currentWeight ? parseFloat(ex.currentWeight) : null,
            exercise_type: ex.exerciseType ?? null,
            notes: ex.notes,
            is_custom: ex.isCustom ?? false,
        }, { onConflict: 'user_id,id' })
    if (error) throw error
}

export async function getCustomExercises(): Promise<ExerciseLibraryRow[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('exercise_library')
        .select('*')
    if (error) return []
    return (data ?? []) as ExerciseLibraryRow[]
}

export async function deleteExerciseFromLibrary(id: string) {
    const supabase = await getClient()
    const { error } = await supabase.from('exercise_library').delete().eq('id', id)
    if (error) throw error
}

export async function getExerciseWeights(): Promise<Record<string, number>> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('exercise_library')
        .select('id, current_weight')
        .not('current_weight', 'is', null)
    if (error) return {}
    return Object.fromEntries(
        (data ?? []).map((r: { id: string; current_weight: number }) => [r.id, r.current_weight])
    )
}

export async function getProgressData() {
    const [sessions, sleepLogs] = await Promise.all([
        getRecentSessions(50),
        getSleepLogs(60),
    ])
    return { sessions, sleepLogs }
}

export async function getPersonalRecords(): Promise<{
    exercise: string
    weight: number
    date: string
}[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('personal_records_view')
        .select('*')
        .order('weight', { ascending: false })
        .limit(6)
    if (error) return []
    return (data ?? []).map((row: { exercise: string; weight: number; date: string }) => ({
        exercise: row.exercise,
        weight: row.weight,
        date: parseLocalDate(row.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    }))
}

export async function getHoldPersonalRecords(): Promise<{
    exercise: string; weight: number; date: string; duration: number; isHold: true
}[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('hold_personal_records_view')
        .select('*')
        .order('duration', { ascending: false })
        .limit(4)
    if (error) return []
    return (data ?? []).map((row: { exercise: string; duration: number; date: string }) => ({
        exercise: row.exercise,
        weight: 0,
        duration: row.duration,
        isHold: true as const,
        date: parseLocalDate(row.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    }))
}

export async function saveDayOverride(
    date: string,
    dayType: string,
    label: string
) {
    const supabase = await getClient()
    const { error: deleteError } = await supabase
        .from('day_overrides')
        .delete()
        .eq('date', date)
        .eq('is_logged', false)

    if (deleteError) throw deleteError

    const { error } = await supabase
        .from('day_overrides')
        .insert({
            date,
            day_type: dayType,
            label,
            is_logged: false,
            updated_at: new Date().toISOString(),
        })
    if (error) throw error
}

export async function getDayOverrides(
    startDate: string,
    endDate: string
): Promise<DayOverrideRow[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('day_overrides')
        .select('*')
        .gte('date', startDate)
        .lte('date', endDate)
    if (error) return []
    return (data ?? []) as DayOverrideRow[]
}

export async function getDayTypeTemplates(): Promise<DayTypeExercise[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('day_type_templates')
        .select('*')
        .order('day_type')
        .order('display_order')
    if (error) return []
    return (data ?? []) as DayTypeExercise[]
}

export async function saveDayTypeTemplate(exercises: DayTypeExercise[]): Promise<void> {
    if (exercises.length === 0) return
    const supabase = await getClient()
    const { error } = await supabase
        .from('day_type_templates')
        .upsert(exercises, { onConflict: 'user_id,day_type,exercise_id' })
    if (error) throw error
}

export async function deleteDayTypeExercise(dayType: string, exerciseId: string): Promise<void> {
    const supabase = await getClient()
    const { error } = await supabase
        .from('day_type_templates')
        .delete()
        .eq('day_type', dayType)
        .eq('exercise_id', exerciseId)
    if (error) throw error
}

export async function getSessionById(sessionId: string): Promise<WorkoutSessionWithExercises | null> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('workout_sessions')
        .select(`
      *,
      exercise_logs (
        *,
        set_logs (*)
      )
    `)
        .eq('id', sessionId)
        .maybeSingle()
    if (error) return null
    return data as WorkoutSessionWithExercises
}

export async function deleteSession(sessionId: string): Promise<void> {
    const supabase = await getClient()
    const { error } = await supabase
        .from('workout_sessions')
        .delete()
        .eq('id', sessionId)
    if (error) throw error
}

export async function getLastSessionByDayType(dayType: string): Promise<WorkoutSessionWithExercises | null> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('workout_sessions')
        .select(`
      *,
      exercise_logs (
        *,
        set_logs (*)
      )
    `)
        .eq('day_type', dayType)
        .order('date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
    if (error) return null
    return data as WorkoutSessionWithExercises
}

export async function getProgressionSuggestions(): Promise<Record<string, number>> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('exercise_logs')
        .select(`
      exercise_id,
      exercise_name,
      set_logs (reps, weight_lbs, completed),
      workout_sessions!inner (date)
    `)
        .order('created_at', { ascending: false })
        .limit(100)

    if (error) return {}

    const customExercises = await getCustomExercises().catch(() => [])
    const movementTypeById: Record<string, string> = {}
    for (const ex of EXERCISE_LIBRARY) movementTypeById[ex.id] = ex.movementType
    for (const ex of customExercises) if (ex.movement_type) movementTypeById[ex.id] = ex.movement_type

    const exerciseHistory: Record<string, ExerciseSessionPoint[]> = {}

    for (const log of (data ?? []) as unknown as ExerciseLogWithSessionDate[]) {
        const id = log.exercise_id
        const date = log.workout_sessions.date
        const completedSets = (log.set_logs ?? []).filter(s => s.completed && s.weight_lbs)
        if (!completedSets.length) continue

        const maxWeight = Math.max(...completedSets.map(s => s.weight_lbs ?? 0))
        const avgReps = completedSets.reduce((a, s) => a + (s.reps ?? 0), 0) / completedSets.length

        if (!exerciseHistory[id]) exerciseHistory[id] = []
        exerciseHistory[id].push({ date, maxWeight, avgReps })
    }

    const suggestions: Record<string, number> = {}

    for (const [id, history] of Object.entries(exerciseHistory)) {
        const sorted = history.sort((a, b) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime())
        const suggestion = suggestNextWeight(sorted, movementTypeById[id])
        if (suggestion !== null) suggestions[id] = suggestion
    }

    return suggestions
}

export async function getPeriodLogs(): Promise<string[]> {
    const supabase = await getClient()
    const { data, error } = await supabase
        .from('period_logs')
        .select('date')
        .order('date', { ascending: false })
        .limit(730)
    if (error) throw error
    return (data ?? [])
        .map((r: { date: string }) => r.date)
        .sort((a, b) => a.localeCompare(b))
}

export async function logPeriodDay(date: string): Promise<void> {
    const supabase = await getClient()
    const { error } = await supabase
        .from('period_logs')
        .upsert({ date }, { onConflict: 'user_id,date' })
    if (error) throw error
}

export async function unlogPeriodDay(date: string): Promise<void> {
    const supabase = await getClient()
    const { error } = await supabase
        .from('period_logs')
        .delete()
        .eq('date', date)
    if (error) throw error
}

export async function clearAllData(): Promise<void> {
    const supabase = await getClient()
    // Delete session data in dependency order. RLS scopes every one of these
    // to the calling user's own rows, so ".neq(id, nil-uuid)" -- matching
    // everything a real row could have -- is a safe "delete all of mine".
    const NIL = '00000000-0000-0000-0000-000000000000'
    let { error } = await supabase.from('set_logs').delete().neq('id', NIL)
    if (error) throw error
    ;({ error } = await supabase.from('exercise_logs').delete().neq('id', NIL))
    if (error) throw error
    ;({ error } = await supabase.from('workout_sessions').delete().neq('id', NIL))
    if (error) throw error
    ;({ error } = await supabase.from('sleep_logs').delete().neq('id', NIL))
    if (error) throw error
    // Reset working weights in the exercise library (keep exercises, clear logged weights)
    ;({ error } = await supabase.from('exercise_library').update({ current_weight: null }).neq('id', NIL))
    if (error) throw error
}
