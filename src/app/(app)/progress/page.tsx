import { loadProgressData, ProgressData } from '@/lib/progressData'
import ProgressContent from '@/components/progress/ProgressContent'

export const revalidate = 60

const EMPTY_DATA: ProgressData = {
    stats: { streak: 0, avgSleep: 0, workoutsThisMonth: 0, workoutsThisWeek: 0, weeklyGoal: 5 },
    weeklyWorkouts: [],
    monthlyWorkouts: [],
    exerciseHistory: {},
    sleepData: [],
    scatterData: [],
    moodData: [],
    moodScatterData: [],
    personalRecords: [],
}

export default async function ProgressPage() {
    const data = await loadProgressData().catch(() => EMPTY_DATA)
    return <ProgressContent data={data} />
}
