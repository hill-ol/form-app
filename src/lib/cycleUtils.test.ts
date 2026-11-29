import { describe, it, expect, vi, afterEach } from 'vitest'
import { findCycleStarts, getCyclePhaseFromLogs } from './cycleUtils'

// Fix "today" so day-in-cycle math is deterministic.
const TODAY = new Date(2026, 6, 22) // July 22, 2026

afterEach(() => {
    vi.useRealTimers()
})

function freezeToday() {
    vi.useFakeTimers()
    vi.setSystemTime(TODAY)
}

describe('findCycleStarts', () => {
    it('returns an empty array for no logged days', () => {
        expect(findCycleStarts([])).toEqual([])
    })

    it('treats a single logged day as one cycle start', () => {
        expect(findCycleStarts(['2026-07-01'])).toEqual(['2026-07-01'])
    })

    it('groups consecutive days (gap <= 2) into a single cycle', () => {
        expect(findCycleStarts(['2026-07-01', '2026-07-02', '2026-07-03'])).toEqual(['2026-07-01'])
    })

    it('starts a new cycle after a gap greater than 2 days', () => {
        const starts = findCycleStarts(['2026-06-01', '2026-06-02', '2026-06-29', '2026-06-30'])
        expect(starts).toEqual(['2026-06-01', '2026-06-29'])
    })

    it('sorts unsorted input before grouping', () => {
        const starts = findCycleStarts(['2026-06-29', '2026-06-01', '2026-06-30', '2026-06-02'])
        expect(starts).toEqual(['2026-06-01', '2026-06-29'])
    })
})

describe('getCyclePhaseFromLogs', () => {
    it('returns null when no period days are logged', () => {
        expect(getCyclePhaseFromLogs([])).toBeNull()
    })

    it('falls back to a 28-day assumed cycle length with a single logged cycle', () => {
        freezeToday()
        const info = getCyclePhaseFromLogs(['2026-07-22'])
        expect(info).not.toBeNull()
        expect(info!.hasEnoughData).toBe(false)
        expect(info!.derivedCycleLength).toBe(28)
        expect(info!.dayInCycle).toBe(1)
        expect(info!.daysUntilNext).toBeNull()
    })

    it('derives cycle length from the average of recent gaps once 2+ cycles are logged', () => {
        freezeToday()
        // cycles starting 30 days apart each time
        const info = getCyclePhaseFromLogs(['2026-05-24', '2026-06-23', '2026-07-23'])
        expect(info!.hasEnoughData).toBe(true)
        expect(info!.derivedCycleLength).toBe(30)
    })

    it('keeps dayInCycle within [1, derivedCycleLength] even for an overdue cycle', () => {
        freezeToday()
        // Latest cycle started 45 days ago with a derived 28-day length -> overdue
        const info = getCyclePhaseFromLogs(['2026-04-01', '2026-04-29', '2026-06-07'])
        expect(info!.dayInCycle).toBeGreaterThanOrEqual(1)
        expect(info!.dayInCycle).toBeLessThanOrEqual(info!.derivedCycleLength)
    })

    it('clamps daysUntilNext to 0 once a cycle is overdue', () => {
        freezeToday()
        const info = getCyclePhaseFromLogs(['2026-04-01', '2026-04-29', '2026-05-27'])
        expect(info!.daysUntilNext).toBe(0)
    })

    it('derives the menstrual phase length from actual logged period-day spans, not a hardcoded 5', () => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date(2026, 5, 26)) // June 26 -- day 6 of the second logged period
        const periodDays = [
            '2026-05-24', '2026-05-25', '2026-05-26', '2026-05-27', '2026-05-28', '2026-05-29', '2026-05-30',
            '2026-06-21', '2026-06-22', '2026-06-23', '2026-06-24', '2026-06-25', '2026-06-26', '2026-06-27',
        ] // two logged periods, each spanning 7 consecutive days
        const info = getCyclePhaseFromLogs(periodDays)
        expect(info!.dayInCycle).toBe(6)
        // With two logged 7-day periods, day 6 should still read as menstrual --
        // the old hardcoded 5-day assumption would have already called this follicular.
        expect(info!.phase).toBe('menstrual')
    })
})
