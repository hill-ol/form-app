export default function DashboardSectionsSkeleton() {
    return (
        <div className="space-y-3">
            <div className="h-20 rounded-2xl animate-pulse" style={{ background: '#f5f0e8' }} />
            <div className="h-28 rounded-2xl animate-pulse" style={{ background: '#f5f0e8' }} />
            <div className="h-40 rounded-2xl animate-pulse" style={{ background: '#f5f0e8' }} />
            <div className="h-28 rounded-2xl animate-pulse" style={{ background: '#f5f0e8' }} />
            <div className="flex gap-2">
                <div className="flex-1 h-24 rounded-2xl animate-pulse" style={{ background: '#f5f0e8' }} />
                <div className="flex-1 h-24 rounded-2xl animate-pulse" style={{ background: '#f5f0e8' }} />
                <div className="flex-1 h-24 rounded-2xl animate-pulse" style={{ background: '#f5f0e8' }} />
            </div>
            <div className="h-48 rounded-2xl animate-pulse" style={{ background: '#f5f0e8' }} />
        </div>
    )
}