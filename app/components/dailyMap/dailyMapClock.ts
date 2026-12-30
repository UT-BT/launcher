import type { DailyMapToday } from '@/app/utils/dailyMapApi'

export const SECOND_MS = 1000
export const RELOAD_FIRST_MS = 300
export const RELOAD_SOON_MS = 3000
export const RELOAD_SOON_TRIES = 3
export const RELOAD_RETRY_MS = 30_000
export const RELOAD_SPREAD_MS = 1500

const DAY_MS = 86_400_000

export function isDayOver(endsAt: string | undefined, serverNow: number): boolean {
    return serverNow >= Date.parse(endsAt ?? '')
}

export function reloadDelay(earlierTries: number, random: number): number {
    const wait = earlierTries === 0 ? RELOAD_FIRST_MS : earlierTries <= RELOAD_SOON_TRIES ? RELOAD_SOON_MS : RELOAD_RETRY_MS
    return wait + random * RELOAD_SPREAD_MS
}

export function untilNextSecond(serverNow: number): number {
    return SECOND_MS - (serverNow % SECOND_MS)
}

export function runningDay(today: Pick<DailyMapToday, 'next_starts_at'> | null): string | null {
    const next = Date.parse(today?.next_starts_at.slice(0, 10) ?? '')
    return Number.isNaN(next) ? null : new Date(next - DAY_MS).toISOString().slice(0, 10)
}
