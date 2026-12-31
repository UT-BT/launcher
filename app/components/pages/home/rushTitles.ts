import { fetchRushPeriod, fetchRushWinners, RUSH_KINDS, type RushKind, type RushProvisionalWinner, type RushWinners } from '@/app/utils/api'
import { formatRush, RUSH_KIND_LABELS } from '@/app/utils/rush'
import { formatZoned, parseApiInstant } from '@/app/utils/timezone'

export interface RushTitles extends Pick<RushWinners, 'holders' | 'provisional'> {
    awardsAt: string | null
}

export interface RushTitleRow {
    kind: RushKind
    title: string
    period: string
    player: Pick<RushProvisionalWinner, 'user_id' | 'alias' | 'active_title'>
    value: string
    unit: string
    provisional: boolean
}

export async function loadRushTitles(accessToken: string, shown: RushTitles | null, signal?: AbortSignal): Promise<RushTitles> {
    const { holders, provisional } = await fetchRushWinners(accessToken, { limit: 1 }, signal)
    if (provisional.length === 0) return { holders, provisional, awardsAt: null }

    const { period } = provisional[0]
    const shownAwardsAt = shown?.provisional[0]?.period === period ? shown.awardsAt : null
    const awardsAt = await fetchRushPeriod(accessToken, period, { limit: 1 }, signal).then(({ awards_at }) => awards_at, () => shownAwardsAt)
    return { holders, provisional, awardsAt }
}

function periodLabel(key: string): string {
    if (!key.includes('-')) return key
    return new Date(`${key}-01T00:00:00Z`).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

function gainLabel(value: number): string {
    return `${Math.round(value) > 0 ? '+' : ''}${formatRush(value)}`
}

export function rushTitleRows({ holders, provisional }: Pick<RushWinners, 'holders' | 'provisional'>): RushTitleRow[] {
    return RUSH_KINDS.flatMap(kind => {
        const next = provisional.find(winner => winner.kind === kind)
        const winner = next ?? holders.find(holder => holder.kind === kind)
        if (!winner) return []
        return [{
            kind,
            title: RUSH_KIND_LABELS[kind],
            period: periodLabel(winner.period),
            player: winner,
            value: kind === 'rising' ? gainLabel(winner.value) : formatRush(winner.value),
            unit: kind === 'rising' ? 'Rating gained' : 'Rating',
            provisional: next !== undefined,
        }]
    })
}

export function awardTimeLabel(awardsAt: string | null, timezone: string): string | null {
    const at = parseApiInstant(awardsAt)
    if (at === null) return null
    return formatZoned(at, timezone, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })
}
