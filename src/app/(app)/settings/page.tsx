import TopNav from '@/components/layout/TopNav'
import WeeklyTemplateEditor from '@/components/settings/WeeklyTemplateEditor'
import DayTypeTemplateEditor from '@/components/settings/DayTypeTemplateEditor'
import ExerciseLibraryEditor from '@/components/settings/ExerciseLibraryEditor'
import TrainingPreferences from '@/components/settings/TrainingPreferences'
import CycleSettings from '@/components/settings/CycleSettings'
import DataSection from '@/components/settings/DataSection'
import { getWeeklyTemplate, getDayTypeTemplates, getCustomExercises, getPreferences, getPeriodLogs } from '@/lib/db'

export default async function SettingsPage() {
    // Fetched once here (one session lookup + JWT sign) instead of each of
    // the 5 data-loading sections below independently re-doing it on mount.
    const [weeklyTemplate, dayTypeTemplates, customExercises, preferences, periodLogs] = await Promise.all([
        getWeeklyTemplate().catch(() => []),
        getDayTypeTemplates().catch(() => []),
        getCustomExercises().catch(() => []),
        getPreferences().catch(() => null),
        getPeriodLogs().catch(() => [] as string[]),
    ])

    return (
        <div className="min-h-screen" style={{ backgroundColor: 'var(--cream)' }}>
            <TopNav />

            <div className="md:hidden flex items-center justify-between px-4 pt-5 pb-2">
                <p className="text-xl font-black tracking-tight">
                    FORM <span style={{ color: 'var(--pink)' }}>.</span>
                </p>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                     style={{ background: 'var(--pink-light)', color: 'var(--pink)' }}>O</div>
            </div>

            <main className="max-w-2xl mx-auto px-4 pt-2 pb-24 md:pb-10">
                <div className="mb-4" style={{ animation: 'cardIn 0.25s ease both' }}>
                    <p className="text-xs font-medium mb-0.5" style={{ color: 'var(--muted)' }}>
                        customize your
                    </p>
                    <p className="text-3xl font-black tracking-tight" style={{ color: 'var(--pink)' }}>
                        experience.
                    </p>
                </div>

                <div className="stagger-children">
                <WeeklyTemplateEditor initialTemplate={weeklyTemplate} />
                <DayTypeTemplateEditor initialTemplates={dayTypeTemplates} initialCustomExercises={customExercises} />
                <TrainingPreferences initialPreferences={preferences} />
                <ExerciseLibraryEditor initialCustomExercises={customExercises} />
                <CycleSettings initialPeriodLogs={periodLogs} />
                <DataSection />

                </div>
            </main>
        </div>
    )
}