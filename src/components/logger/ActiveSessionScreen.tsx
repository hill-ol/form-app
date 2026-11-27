'use client'

import { MutableRefObject } from 'react'
import { LucideIcon } from 'lucide-react'
import { Exercise } from '@/types'
import { ActiveExercise } from '@/lib/sessionUtils'
import { DragGeometry } from '@/hooks/useDragReorder'
import SessionHeader from '@/components/logger/SessionHeader'
import ExerciseCard from '@/components/logger/ExerciseCard'
import AddExerciseSheet from '@/components/logger/AddExerciseSheet'
import RestTimer from '@/components/logger/RestTimer'
import FocusModeOverlay from '@/components/logger/FocusModeOverlay'
import TopNav from '@/components/layout/TopNav'

interface Props {
    dayLabel: string
    DayIcon: LucideIcon
    restTimerOn: boolean
    onToggleTimer: () => void
    onFinish: () => void
    restActive: boolean
    restKey: number
    restDuration: number
    onRestEnd: () => void
    exercises: ActiveExercise[]
    draggingIdx: number | null
    hoverIdx: number | null
    dragInitialRef: MutableRefObject<DragGeometry | null>
    cardRefs: MutableRefObject<(HTMLDivElement | null)[]>
    ghostRef: MutableRefObject<HTMLDivElement | null>
    onDragStart: (index: number, e: React.TouchEvent) => void
    onUpdateExercise: (index: number, updated: ActiveExercise) => void
    onRemoveExercise: (index: number) => void
    onSetComplete: () => void
    onMoveExercise: (index: number, direction: 'up' | 'down') => void
    onAddExerciseClick: () => void
    focusMode: boolean
    onOpenFocusMode: () => void
    onCloseFocusMode: () => void
    showAddSheet: boolean
    selectedDayType: string
    onAddExercise: (ex: Exercise) => void
    onCloseAddSheet: () => void
}

export default function ActiveSessionScreen({
    dayLabel, DayIcon, restTimerOn, onToggleTimer, onFinish,
    restActive, restKey, restDuration, onRestEnd,
    exercises, draggingIdx, hoverIdx, dragInitialRef, cardRefs, ghostRef, onDragStart,
    onUpdateExercise, onRemoveExercise, onSetComplete, onMoveExercise, onAddExerciseClick,
    focusMode, onOpenFocusMode, onCloseFocusMode, showAddSheet, selectedDayType, onAddExercise, onCloseAddSheet,
}: Props) {
    return (
        <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--cream)' }}>
            <TopNav/>
            <SessionHeader
                dayName={dayLabel}
                DayIcon={DayIcon}
                restTimerOn={restTimerOn}
                onToggleTimer={onToggleTimer}
                onFinish={onFinish}
                onFocus={onOpenFocusMode}
            />

            <div
                className="flex-1 overflow-y-auto px-4 pt-3"
                style={{ paddingBottom: '140px' }}>
                {restActive && restTimerOn && (
                    <RestTimer
                        key={restKey}
                        seconds={restDuration}
                        onComplete={onRestEnd}
                        onSkip={onRestEnd}
                    />
                )}

                {/* dragInitialRef is read during render below by design: useDragReorder
                    intentionally keeps drag geometry in a ref (not state) so per-frame
                    touch updates skip re-rendering entirely — see its header comment. */}
                {/* eslint-disable react-hooks/refs */}
                {exercises.map((ex, i) => {
                    const isDragging = i === draggingIdx
                    // Compute translateY shift for non-dragging cards
                    let shiftY = 0
                    if (draggingIdx !== null && hoverIdx !== null && !isDragging && dragInitialRef.current) {
                        const h = dragInitialRef.current.cardHeight + 12
                        if (draggingIdx < hoverIdx && i > draggingIdx && i <= hoverIdx) shiftY = -h
                        else if (draggingIdx > hoverIdx && i >= hoverIdx && i < draggingIdx) shiftY = h
                    }
                    return (
                        <div
                            key={ex.instanceId}
                            ref={el => { cardRefs.current[i] = el }}
                            style={{
                                animation: draggingIdx === null ? `slideInUp 0.2s var(--motion-ease-out) ${i * 0.05}s both` : 'none',
                                opacity: isDragging ? 0 : 1,
                                transform: `translateY(${shiftY}px)`,
                                transition: isDragging ? 'none' : 'transform 0.22s var(--motion-ease-out), opacity 0.1s',
                                position: 'relative',
                            }}>
                            <ExerciseCard
                                exercise={ex}
                                onChange={updated => onUpdateExercise(i, updated)}
                                onRemove={() => onRemoveExercise(i)}
                                onSetComplete={onSetComplete}
                                restTimerOn={restTimerOn}
                                canMoveUp={i > 0}
                                canMoveDown={i < exercises.length - 1}
                                onMoveUp={() => onMoveExercise(i, 'up')}
                                onMoveDown={() => onMoveExercise(i, 'down')}
                                isDragging={false}
                                onDragStart={e => onDragStart(i, e)}
                            />
                        </div>
                    )
                })}

                {/* Ghost card — follows finger during drag */}
                {draggingIdx !== null && dragInitialRef.current && (
                    <div
                        ref={ghostRef}
                        style={{
                            position: 'fixed',
                            top: dragInitialRef.current.cardTop,
                            left: dragInitialRef.current.cardLeft,
                            width: dragInitialRef.current.cardWidth,
                            zIndex: 9999,
                            pointerEvents: 'none',
                            borderRadius: '16px',
                            overflow: 'hidden',
                            background: '#fff',
                            border: '1.5px solid var(--pink)',
                            boxShadow: '0 24px 56px rgba(0,0,0,0.22), 0 4px 16px rgba(232,65,122,0.18)',
                            transform: 'scale(1.03) rotate(0.7deg)',
                        }}>
                        <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', flexShrink: 0 }}>
                                {[0, 1, 2].map(n => (
                                    <div key={n} style={{ width: '18px', height: '2px', borderRadius: '2px', background: 'var(--pink)' }} />
                                ))}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <p style={{ fontWeight: 900, fontSize: '14px', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {exercises[draggingIdx]?.exerciseName}
                                </p>
                                <p style={{ fontSize: '12px', color: 'var(--muted)', margin: 0 }}>
                                    {exercises[draggingIdx]?.muscleGroup} · {exercises[draggingIdx]?.sets.length} sets
                                </p>
                            </div>
                        </div>
                    </div>
                )}
                {/* eslint-enable react-hooks/refs */}

                <button
                    onClick={onAddExerciseClick}
                    className="w-full py-4 rounded-2xl flex items-center justify-center gap-2 font-black uppercase tracking-wider transition-all active:scale-95"
                    style={{
                        background: 'transparent',
                        border: '1.5px dashed var(--border)',
                        color: 'var(--muted)',
                        fontSize: '12px',
                        cursor: 'pointer',
                        marginTop: '4px',
                    }}>
                    + Add exercise
                </button>
            </div>

            <div style={{
                position: 'fixed', bottom: '64px', left: 0, right: 0,
                padding: '12px 16px',
                background: 'var(--cream)',
                borderTop: '0.5px solid var(--border)',
            }}>
                <button
                    onClick={onFinish}
                    className="w-full py-4 rounded-full text-white font-black uppercase tracking-widest text-sm transition-all active:scale-95"
                    style={{
                        background: 'var(--pink)',
                        maxWidth: '640px',
                        display: 'block',
                        margin: '0 auto',
                        cursor: 'pointer',
                        border: 'none',
                    }}>
                    Finish Session
                </button>
            </div>

            {focusMode && (
                <FocusModeOverlay
                    exercises={exercises}
                    dayLabel={dayLabel}
                    restActive={restActive}
                    restTimerOn={restTimerOn}
                    onClose={onCloseFocusMode}
                />
            )}

            {showAddSheet && (
                <AddExerciseSheet
                    currentDayType={selectedDayType}
                    onAdd={onAddExercise}
                    onClose={onCloseAddSheet}
                />
            )}
        </div>
    )
}
