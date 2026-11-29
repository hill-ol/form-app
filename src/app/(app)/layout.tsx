'use client'

import ActiveSessionBanner from '@/components/logger/ActiveSessionBanner'
import BottomNav from '@/components/layout/BottomNav'
import { BottomNavVisibilityProvider } from '@/components/layout/BottomNavVisibility'

export default function AppLayout({ children }: { children: React.ReactNode }) {
    return (
        <BottomNavVisibilityProvider>
            <ActiveSessionBanner />
            {children}
            <BottomNav />
        </BottomNavVisibilityProvider>
    )
}