import { getPreferences, getWeeklyTemplate, getLastSessionByDayType, getProgressionSuggestions, getDayTypeTemplates, getCustomExercises } from '@/lib/db'
import LogPageClient from '@/components/logger/LogPageClient'

export default async function LogPage() {
    const [preferences, template] = await Promise.all([
        getPreferences().catch(() => null),
        getWeeklyTemplate().catch(() => []),
    ])

    const todayDow = new Date().getDay()
    const todayEntry = template.find(t => t.dayOfWeek === todayDow)
    const dayType = todayEntry?.dayType ?? 'push'

    const [last, progressionSuggestions] = await Promise.all([
        getLastSessionByDayType(dayType).catch(() => null),
        getProgressionSuggestions().catch(() => ({})),
    ])

    let dayTypeTemplates: Awaited<ReturnType<typeof getDayTypeTemplates>> = []
    let customExercises: Awaited<ReturnType<typeof getCustomExercises>> = []
    if (!last?.exercise_logs?.length) {
        [dayTypeTemplates, customExercises] = await Promise.all([
            getDayTypeTemplates().catch(() => []),
            getCustomExercises().catch(() => []),
        ])
    }

    return (
        <LogPageClient
            initialPreferences={preferences}
            initialTemplate={template}
            initialDayType={dayType}
            initialLastSession={last}
            initialProgressionSuggestions={progressionSuggestions}
            initialDayTypeTemplates={dayTypeTemplates}
            initialCustomExercises={customExercises}
        />
    )
}