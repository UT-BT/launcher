const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

export function timeLeft(endsAt: string, now: number): string | null {
    const left = Date.parse(endsAt) - now
    if (Number.isNaN(left) || left <= 0) return null
    const days = Math.floor(left / DAY_MS)
    const hours = Math.floor((left % DAY_MS) / HOUR_MS)
    if (days >= 7 || (days > 0 && hours === 0)) return days === 1 ? '1 day' : `${days} days`
    if (days > 0) return `${days} d ${hours} h`
    if (hours > 0) return `${hours} h ${Math.floor((left % HOUR_MS) / MINUTE_MS)} min`
    return `${Math.max(1, Math.floor(left / MINUTE_MS))} min`
}

export function elapsedShare(startsAt: string, endsAt: string, now: number): number {
    const start = Date.parse(startsAt)
    const length = Date.parse(endsAt) - start
    if (!(length > 0)) return 0
    return Math.min(1, Math.max(0, (now - start) / length))
}
