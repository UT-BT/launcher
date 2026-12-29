import type { DailyMapToday } from '@/app/utils/dailyMapApi'

export const RELOAD_SPREAD_MS = 6000
export const RELOAD_RETRY_MS = 30_000

const DAY_MS = 86_400_000

export function isDayOver(endsAt: string | undefined, serverNow: number): boolean {
    return serverNow >= Date.parse(endsAt ?? '')
}

export function reloadDelay(earlierTries: number, random: number): number {
    return (earlierTries > 0 ? RELOAD_RETRY_MS : 0) + random * RELOAD_SPREAD_MS
}

export function runningDay(today: Pick<DailyMapToday, 'next_starts_at'> | null): string | null {
    const next = Date.parse(today?.next_starts_at.slice(0, 10) ?? '')
    return Number.isNaN(next) ? null : new Date(next - DAY_MS).toISOString().slice(0, 10)
}
