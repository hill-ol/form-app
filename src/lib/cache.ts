// Simple in-memory cache for data that rarely changes but gets fetched from
// several independent components. Call .get() with the same loader each time —
// concurrent calls while a fetch is in flight share one request instead of
// firing duplicates. Call .invalidate() wherever the underlying data mutates.
export class ModuleCache<T> {
    private value: T | null = null
    private expiresAt = 0
    private inflight: Promise<T> | null = null
    private readonly ttlMs: number

    constructor(ttlMs: number = Infinity) {
        this.ttlMs = ttlMs
    }

    async get(loader: () => Promise<T>): Promise<T> {
        if (this.value !== null && Date.now() < this.expiresAt) {
            return this.value
        }
        if (this.inflight) return this.inflight

        this.inflight = loader()
            .then(result => {
                this.value = result
                this.expiresAt = Date.now() + this.ttlMs
                return result
            })
            .finally(() => {
                this.inflight = null
            })

        return this.inflight
    }

    invalidate() {
        this.value = null
        this.inflight = null
    }
}
