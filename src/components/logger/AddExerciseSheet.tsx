'use client'

import { useState, useEffect } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { EXERCISE_LIBRARY } from '@/lib/placeholder'
import { Exercise, DayType, MuscleGroup, Equipment, MovementType } from '@/types'
import CalendarPopupPortal from '@/components/calendar/CalendarPopupPortal'
import { EXERCISE_FILTER_DAY_TYPES, WORKOUT_DAY_TYPES } from '@/lib/constants'

interface Props {
    currentDayType: string
    onAdd: (exercise: Exercise) => void
    onClose: () => void
}

const MUSCLE_GROUPS: MuscleGroup[] = ['chest', 'shoulders', 'triceps', 'back', 'biceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core', 'full body']
const EQUIPMENT_OPTIONS: Equipment[] = ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'kettlebell', 'resistance band']
const MOVEMENT_TYPES: MovementType[] = ['compound', 'isolation']
const EXERCISE_TYPES: { value: NonNullable<Exercise['exerciseType']>; label: string }[] = [
    { value: 'strength', label: 'Strength' },
    { value: 'bodyweight', label: 'Bodyweight' },
    { value: 'hold', label: 'Hold' },
    { value: 'cardio', label: 'Cardio' },
    { value: 'yoga', label: 'Yoga' },
]

interface NewExerciseState {
    name: string
    exerciseType: NonNullable<Exercise['exerciseType']>
    primaryMuscle: MuscleGroup
    equipment: Equipment
    movementType: MovementType
    dayType: DayType[]
}

function defaultNewExercise(currentDayType: string): NewExerciseState {
    return {
        name: '',
        exerciseType: 'strength',
        primaryMuscle: 'chest',
        equipment: 'barbell',
        movementType: 'compound',
        dayType: [currentDayType as DayType],
    }
}

export default function AddExerciseSheet({ currentDayType, onAdd, onClose }: Props) {
    const [query, setQuery] = useState('')
    const [filter, setFilter] = useState<string>(currentDayType)
    const [allExercises, setAllExercises] = useState<Exercise[]>(EXERCISE_LIBRARY)
    const [creatingNew, setCreatingNew] = useState(false)
    const [newExercise, setNewExercise] = useState<NewExerciseState>(() => defaultNewExercise(currentDayType))
    const [saving, setSaving] = useState(false)
    const [saveError, setSaveError] = useState<string | null>(null)

    const DAY_FILTERS: readonly string[] = EXERCISE_FILTER_DAY_TYPES
    const DAY_TYPE_OPTIONS: readonly string[] = WORKOUT_DAY_TYPES

    useEffect(() => {
        async function load() {
            try {
                const { getCustomExercises } = await import('@/lib/db')
                const dbRows = await getCustomExercises()
                const mapped: Exercise[] = dbRows.map(ex => ({
                    id: ex.id,
                    name: ex.name,
                    dayType: (ex.day_types ?? []) as DayType[],
                    muscleGroups: (ex.muscle_groups ?? []) as MuscleGroup[],
                    primaryMuscle: (ex.primary_muscle ?? '') as MuscleGroup,
                    equipment: (ex.equipment ?? []) as Equipment[],
                    movementType: (ex.movement_type ?? '') as MovementType,
                    currentWeight: ex.current_weight ? String(ex.current_weight) : undefined,
                    exerciseType: (ex.exercise_type ?? undefined) as Exercise['exerciseType'],
                    notes: ex.notes ?? undefined,
                }))
                const seen = new Set<string>()
                const merged: Exercise[] = []
                for (const ex of [...mapped, ...EXERCISE_LIBRARY]) {
                    if (!seen.has(ex.id)) { seen.add(ex.id); merged.push(ex) }
                }
                setAllExercises(merged.sort((a, b) => a.name.localeCompare(b.name)))
            } catch { /* keep built-ins */ }
        }
        load()
    }, [])

    const filtered = allExercises.filter(ex => {
        const matchesQuery = ex.name.toLowerCase().includes(query.toLowerCase()) ||
            ex.primaryMuscle.toLowerCase().includes(query.toLowerCase())
        const matchesFilter = filter === 'all' || ex.dayType.includes(filter as never)
        return matchesQuery && matchesFilter
    })

    function openCreateNew() {
        setNewExercise(defaultNewExercise(currentDayType))
        setSaveError(null)
        setCreatingNew(true)
    }

    function toggleDayType(dayType: string) {
        setNewExercise(prev => {
            const dt = dayType as DayType
            const next = prev.dayType.includes(dt)
                ? prev.dayType.filter(d => d !== dt)
                : [...prev.dayType, dt]
            return { ...prev, dayType: next }
        })
    }

    async function createAndAddExercise() {
        const name = newExercise.name.trim()
        if (!name || saving) return

        const ex: Exercise = {
            id: `custom-${Date.now()}`,
            name,
            dayType: newExercise.dayType.length ? newExercise.dayType : [currentDayType as DayType],
            muscleGroups: [newExercise.primaryMuscle],
            primaryMuscle: newExercise.primaryMuscle,
            equipment: [newExercise.equipment],
            movementType: newExercise.movementType,
            exerciseType: newExercise.exerciseType,
        }

        setSaving(true)
        setSaveError(null)
        try {
            const { saveExerciseToLibrary } = await import('@/lib/db')
            await saveExerciseToLibrary({
                id: ex.id,
                name: ex.name,
                dayTypes: ex.dayType,
                muscleGroups: ex.muscleGroups,
                primaryMuscle: ex.primaryMuscle,
                equipment: ex.equipment,
                movementType: ex.movementType,
                exerciseType: ex.exerciseType,
                isCustom: true,
            })
        } catch (e) {
            setSaving(false)
            setSaveError(e instanceof Error ? e.message : 'Failed to save — check your connection.')
            return
        }

        onAdd(ex)
        onClose()
    }

    if (creatingNew) {
        return (
            <CalendarPopupPortal onClose={onClose}>
                <div className="w-10 h-1 rounded-full mx-auto mb-4" style={{ background: '#e8e0d0' }} />

                <div className="flex items-center gap-2 mb-4">
                    <button
                        onClick={() => setCreatingNew(false)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', padding: 0, display: 'flex' }}>
                        <ArrowLeft size={16} />
                    </button>
                    <p className="text-lg font-black">New exercise</p>
                </div>

                <div className="space-y-4">
                    <div>
                        <p className="font-bold uppercase tracking-widest mb-2"
                           style={{ fontSize: '10px', color: 'var(--muted)' }}>
                            Exercise name
                        </p>
                        <input
                            type="text"
                            placeholder="e.g. Sled Push"
                            value={newExercise.name}
                            onChange={e => setNewExercise(prev => ({ ...prev, name: e.target.value }))}
                            className="w-full rounded-xl px-4 py-2.5 font-semibold"
                            style={{
                                border: '1.5px solid var(--border)',
                                background: 'var(--cream)',
                                fontFamily: 'Inter, sans-serif',
                                fontSize: '14px',
                                outline: 'none',
                            }}
                            autoFocus
                        />
                    </div>

                    <div>
                        <p className="font-bold uppercase tracking-widest mb-2"
                           style={{ fontSize: '10px', color: 'var(--muted)' }}>
                            Tracking type
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {EXERCISE_TYPES.map(et => (
                                <button key={et.value}
                                        onClick={() => setNewExercise(prev => ({ ...prev, exerciseType: et.value }))}
                                        className="font-bold rounded-full transition-all active:scale-95"
                                        style={{
                                            padding: '5px 12px', fontSize: '11px', cursor: 'pointer', border: 'none',
                                            background: newExercise.exerciseType === et.value ? 'var(--pink)' : '#f5f0e8',
                                            color: newExercise.exerciseType === et.value ? '#fff' : '#aaa',
                                        }}>
                                    {et.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <p className="font-bold uppercase tracking-widest mb-2"
                           style={{ fontSize: '10px', color: 'var(--muted)' }}>
                            Primary muscle
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {MUSCLE_GROUPS.map(m => (
                                <button key={m}
                                        onClick={() => setNewExercise(prev => ({ ...prev, primaryMuscle: m }))}
                                        className="font-bold rounded-full transition-all active:scale-95"
                                        style={{
                                            padding: '5px 12px', fontSize: '11px', cursor: 'pointer', border: 'none',
                                            background: newExercise.primaryMuscle === m ? 'var(--pink)' : '#f5f0e8',
                                            color: newExercise.primaryMuscle === m ? '#fff' : '#aaa',
                                        }}>
                                    {m}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <p className="font-bold uppercase tracking-widest mb-2"
                           style={{ fontSize: '10px', color: 'var(--muted)' }}>
                            Equipment
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {EQUIPMENT_OPTIONS.map(eq => (
                                <button key={eq}
                                        onClick={() => setNewExercise(prev => ({ ...prev, equipment: eq }))}
                                        className="font-bold rounded-full transition-all active:scale-95"
                                        style={{
                                            padding: '5px 12px', fontSize: '11px', cursor: 'pointer', border: 'none',
                                            background: newExercise.equipment === eq ? 'var(--pink)' : '#f5f0e8',
                                            color: newExercise.equipment === eq ? '#fff' : '#aaa',
                                        }}>
                                    {eq}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <p className="font-bold uppercase tracking-widest mb-2"
                           style={{ fontSize: '10px', color: 'var(--muted)' }}>
                            Movement type
                        </p>
                        <div className="flex gap-2">
                            {MOVEMENT_TYPES.map(mt => (
                                <button key={mt}
                                        onClick={() => setNewExercise(prev => ({ ...prev, movementType: mt }))}
                                        className="font-bold rounded-full transition-all active:scale-95"
                                        style={{
                                            padding: '5px 16px', fontSize: '11px', cursor: 'pointer', border: 'none',
                                            background: newExercise.movementType === mt ? 'var(--pink)' : '#f5f0e8',
                                            color: newExercise.movementType === mt ? '#fff' : '#aaa',
                                        }}>
                                    {mt}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <p className="font-bold uppercase tracking-widest mb-2"
                           style={{ fontSize: '10px', color: 'var(--muted)' }}>
                            Day type
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {DAY_TYPE_OPTIONS.map(type => (
                                <button key={type}
                                        onClick={() => toggleDayType(type)}
                                        className="font-bold rounded-full transition-all active:scale-95"
                                        style={{
                                            padding: '5px 12px', fontSize: '11px', cursor: 'pointer', border: 'none',
                                            background: newExercise.dayType.includes(type as DayType) ? 'var(--pink)' : '#f5f0e8',
                                            color: newExercise.dayType.includes(type as DayType) ? '#fff' : '#aaa',
                                        }}>
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {saveError && (
                    <p className="text-xs mt-3 text-center" style={{ color: '#DC2626' }}>{saveError}</p>
                )}

                <button
                    onClick={createAndAddExercise}
                    disabled={!newExercise.name.trim() || saving}
                    className="w-full py-3.5 rounded-full font-black uppercase tracking-widest text-xs mt-6 transition-all active:scale-95"
                    style={{
                        background: newExercise.name.trim() ? 'var(--pink)' : '#f0e8da',
                        color: newExercise.name.trim() ? '#fff' : '#aaa',
                        border: 'none',
                        cursor: newExercise.name.trim() && !saving ? 'pointer' : 'default',
                    }}>
                    {saving ? 'Adding…' : 'Add to session'}
                </button>
            </CalendarPopupPortal>
        )
    }

    return (
        <CalendarPopupPortal onClose={onClose}>
            <div className="w-10 h-1 rounded-full mx-auto mb-4" style={{ background: '#e8e0d0' }} />
            <p className="text-lg font-black mb-3">Add exercise</p>

            <input
                type="text"
                placeholder="Search exercises or muscle..."
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="w-full rounded-full px-4 py-2.5 mb-3 text-sm"
                style={{
                    border: '0.5px solid var(--border)',
                    background: 'var(--cream)',
                    fontFamily: 'Inter, sans-serif',
                }}
                autoFocus
            />

            <div className="flex gap-2 overflow-x-auto pb-2 mb-3" style={{ scrollbarWidth: 'none' }}>
                {DAY_FILTERS.map(f => (
                    <button
                        key={f}
                        onClick={() => setFilter(f)}
                        className="flex-shrink-0 text-xs font-bold px-3 py-1.5 rounded-full transition active:scale-95"
                        style={{
                            background: filter === f ? 'var(--pink)' : 'var(--cream)',
                            color: filter === f ? '#fff' : 'var(--muted)',
                            border: filter === f ? '1.5px solid var(--pink)' : '1.5px solid var(--border)',
                        }}>
                        {f}
                    </button>
                ))}
            </div>

            <div className="space-y-0">
                {filtered.slice(0, 20).map(ex => (
                    <div
                        key={ex.id}
                        className="flex items-center justify-between py-3 cursor-pointer transition-transform active:scale-[0.98]"
                        style={{ borderBottom: '0.5px solid #f5f0e8' }}
                        onClick={() => { onAdd(ex); onClose() }}>
                        <div>
                            <p className="text-sm font-bold">{ex.name}</p>
                            <p className="text-xs" style={{ color: 'var(--muted)' }}>
                                {ex.primaryMuscle} · {ex.movementType} · {ex.equipment.join(', ')}
                            </p>
                        </div>
                        <span style={{ color: 'var(--pink)', fontSize: '20px', fontWeight: 900 }}>+</span>
                    </div>
                ))}

                {filtered.length === 0 && (
                    <div className="py-6 text-center">
                        <p className="text-sm font-bold mb-1">No exercises found</p>
                        <p className="text-xs" style={{ color: 'var(--muted)' }}>Try a different search or filter</p>
                    </div>
                )}

                <div
                    className="flex items-center justify-between py-3 cursor-pointer"
                    onClick={openCreateNew}>
                    <div>
                        <p className="text-sm font-bold" style={{ color: 'var(--pink)' }}>+ Create custom exercise</p>
                        <p className="text-xs" style={{ color: 'var(--muted)' }}>Add something not in the library</p>
                    </div>
                    <ArrowRight size={16} style={{ color: 'var(--pink)' }} />
                </div>
            </div>
        </CalendarPopupPortal>
    )
}
