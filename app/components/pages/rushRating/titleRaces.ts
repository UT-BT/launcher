import type { RushKind, RushPlayer } from '@/app/utils/api'
import { fetchRushPeriod } from '@/app/utils/rushApi'

export interface RaceEntry {
    player: RushPlayer
    value: number
}

export interface TitleRace {
    kind: RushKind
    periodKey: string
    endsAt: string
    leader: RaceEntry
    chaser: RaceEntry | null
    viewerRank: number | null
}

const LEADERS = { limit: 2 }

async function loadRace(kind: RushKind, accessToken: string, signal: AbortSignal): Promise<TitleRace | null> {
    const key = kind === 'year' ? 'current-year' : 'current-month'
    const period = await fetchRushPeriod(accessToken, key, { ...LEADERS, race: kind === 'rising' ? 'rising' : 'score' }, signal)
    const [leader, chaser] = period.rows.map(row => ({ player: row, value: 'gained' in row ? row.gained : row.score }))
    if (period.state !== 'open' || !leader) return null
    return { kind, periodKey: period.key, endsAt: period.ends_at, leader, chaser: chaser ?? null, viewerRank: period.me?.rank ?? null }
}

export async function loadTitleRaces(accessToken: string, signal: AbortSignal): Promise<TitleRace[]> {
    const kinds: RushKind[] = ['month', 'rising', 'year']
    const races = await Promise.all(kinds.map(kind => loadRace(kind, accessToken, signal).catch(() => null)))
    return races.filter(race => race !== null)
}
