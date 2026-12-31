import type { RushTrophy, RushUser } from '@/app/utils/api'
import { formatRush, RUSH_KIND_LABELS } from '@/app/utils/rush'

export interface RushTrophyView {
    kind: RushTrophy['kind']
    key: string
    title: string
    period: string
    label: string
    value: string
}

const KIND_ORDER: RushTrophy['kind'][] = ['year', 'month', 'rising']

export function hasRushResults({ rating, trophies, month }: Pick<RushUser, 'rating' | 'trophies' | 'month'>): boolean {
    return rating > 0 || trophies.length > 0 || formatRushBonus(month.bonus) !== null
}

export function formatRushPeriod(key: string): string {
    if (!key.includes('-')) return key
    return new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function formatRushGain(gained: number): string {
    const amount = formatRush(Math.abs(gained))
    if (amount === '0') return amount
    return `${gained > 0 ? '+' : '−'}${amount}`
}

export function formatRushBonus(bonus: number | undefined): string | null {
    return bonus ? formatRushGain(bonus) : null
}

function lastMonth(period: string): string {
    return period.includes('-') ? period : `${period}-12`
}

export function rushTrophies(trophies: RushTrophy[]): RushTrophyView[] {
    return [...trophies]
        .sort((a, b) => lastMonth(b.period).localeCompare(lastMonth(a.period)) || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
        .map(({ kind, period, value }) => ({
            kind,
            key: `${kind}-${period}`,
            title: RUSH_KIND_LABELS[kind],
            period: formatRushPeriod(period),
            label: kind === 'rising' ? 'Rating gained' : 'Rating',
            value: kind === 'rising' ? formatRushGain(value) : formatRush(value),
        }))
}
