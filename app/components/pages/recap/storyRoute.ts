import type { RecapStatus } from '@/app/utils/api'

export type StoryRouteInput = { view: string; year?: number; playerId?: string; community?: boolean }

export type StoryTarget =
    | { kind: 'wait' }
    | { kind: 'home' }
    | { kind: 'choose'; year: number }
    | { kind: 'player'; year: number; playerId: string }
    | { kind: 'community'; year: number }

export function newestLiveYear(status: RecapStatus | null): number | null {
    if (!status || status.years.length === 0) return null
    return Math.max(...status.years)
}

export function resolveStoryTarget(input: StoryRouteInput, status: RecapStatus | null, settled: boolean, userId: string | null): StoryTarget {
    if (!settled) return { kind: 'wait' }
    const newest = newestLiveYear(status)
    if (!status?.live || newest === null) return { kind: 'home' }
    if (input.view === 'recap') return { kind: 'choose', year: newest }
    const year = input.year
    if (year === undefined || !status.years.includes(year)) return { kind: 'home' }
    if (input.community) return { kind: 'community', year }
    if (input.view === 'recap-player' && input.playerId) return { kind: 'player', year, playerId: input.playerId }
    if (userId && status.me?.years.includes(year)) return { kind: 'player', year, playerId: userId }
    return { kind: 'community', year }
}
