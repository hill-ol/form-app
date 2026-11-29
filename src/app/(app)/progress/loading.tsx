import TopNav from '@/components/layout/TopNav'

export default function ProgressLoading() {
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

            <main className="max-w-2xl mx-auto px-4 pt-2 pb-24 md:pb-10 space-y-3">
                <div className="mb-3">
                    <p className="text-xs font-medium mb-0.5" style={{ color: 'var(--muted)' }}>
                        good work,
                    </p>
                    <p className="text-3xl font-black tracking-tight" style={{ color: 'var(--pink)' }}>
                        olivia.
                    </p>
                </div>

                <div className="space-y-3">
                    {[1, 2, 3, 4, 5, 6, 7].map(i => (
                        <div key={i} className="h-24 rounded-2xl animate-pulse"
                             style={{ background: '#f5f0e8' }} />
                    ))}
                </div>
            </main>
        </div>
    )
}
