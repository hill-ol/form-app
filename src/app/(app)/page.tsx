import { Suspense } from 'react'
import { connection } from 'next/server'
import TopNav from '@/components/layout/TopNav'
import MoodCheckIn from '@/components/dashboard/MoodCheckIn'
import DashboardGreeting from '@/components/dashboard/DashboardGreeting'
import PullToRefresh from '@/components/dashboard/PullToRefresh'
import DashboardSections from '@/components/dashboard/DashboardSections'
import DashboardSectionsSkeleton from '@/components/dashboard/DashboardSectionsSkeleton'
import { getPreferences } from "@/lib/db";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
    await connection()
    const prefs = await getPreferences()
    if (!prefs) redirect('/onboarding')

    const today = new Date()
    const hour = today.getHours()
    const greeting = hour < 12 ? 'good morning,' : hour < 17 ? 'good afternoon,' : 'good evening,'
    const dateStr = today.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })

    return (
        <div className="min-h-screen" style={{ backgroundColor: 'var(--cream)' }}>
            <PullToRefresh />
            <TopNav />

            <div className="md:hidden flex items-center justify-between px-4 pt-5 pb-2">
                <p className="text-xl font-black tracking-tight">
                    FORM <span style={{ color: 'var(--pink)' }}>.</span>
                </p>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                     style={{ background: 'var(--pink-light)', color: 'var(--pink)' }}>
                    O
                </div>
            </div>

            <main className="max-w-2xl mx-auto px-4 pt-3 md:pt-6 pb-24 md:pb-10 space-y-3 stagger-children">
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
                    <DashboardGreeting greeting={greeting} dateStr={dateStr} />
                    <MoodCheckIn />
                </div>

                <Suspense fallback={<DashboardSectionsSkeleton />}>
                    <DashboardSections />
                </Suspense>
            </main>
        </div>
    )
}