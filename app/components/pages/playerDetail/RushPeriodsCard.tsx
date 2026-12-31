import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { RushPeriodKind, RushUser, RushUserYear } from '@/app/utils/api'
import { formatRush, RUSH_COUNTED_MAPS } from '@/app/utils/rush'
import { KIND_LOOKS, PLACE_LOOKS } from '@/app/components/pages/rushRating/kindLook'
import { formatRushBonus, formatRushGain, formatRushPeriod } from './rushResults'

interface RushPeriodsCardProps {
    results: RushUser | undefined
    loading: boolean
    error: string | null
}

const TITLES: Record<RushPeriodKind, string> = { month: 'This month', year: 'This year' }

function Figure({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
    return (
        <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className={cn('mt-0.5 font-mono text-base font-bold tabular-nums', className ?? 'text-foreground')}>{children}</dd>
        </div>
    )
}

interface PeriodSectionProps {
    kind: RushPeriodKind
    period: RushUserYear | undefined
    gained?: number
    bonus?: string | null
}

function PeriodSection({ kind, period, gained, bonus }: PeriodSectionProps) {
    const { icon: Icon, text } = KIND_LOOKS[kind]
    return (
        <section aria-label={TITLES[kind]} className="min-w-0 space-y-3 p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Icon aria-hidden className={cn('size-4 shrink-0', text)} />
                {TITLES[kind]}
                <span className="text-xs font-normal text-muted-foreground">{formatRushPeriod(period?.key ?? '')}</span>
            </h2>
            {period ? (
                <dl className="flex flex-wrap gap-x-6 gap-y-2">
                    <Figure label="Rank" className={PLACE_LOOKS[period.rank ?? 0]?.text}>{period.rank === null ? '—' : `#${formatRush(period.rank)}`}</Figure>
                    <Figure label="Rating">{formatRush(period.score)}</Figure>
                    {bonus && <Figure label="Map of the Day">{bonus}</Figure>}
                    <Figure label="Maps">{period.maps_counted}/{RUSH_COUNTED_MAPS[kind]}</Figure>
                    {gained !== undefined && <Figure label="Rating gained" className={gained > 0 ? 'text-emerald-300' : undefined}>{formatRushGain(gained)}</Figure>}
                </dl>
            ) : (
                <div aria-hidden className="h-10 animate-pulse rounded-lg bg-hairline/5" />
            )}
        </section>
    )
}

export function RushPeriodsCard({ results, loading, error }: RushPeriodsCardProps) {
    if (!results && !loading) {
        return (
            <div className="bg-card/30 border border-hairline/5 rounded-xl px-4 py-8 text-center text-sm text-red-400">
                {error}
            </div>
        )
    }
    return (
        <div className="bg-card/30 border border-hairline/5 rounded-xl grid grid-cols-1 sm:grid-cols-2 max-sm:divide-y sm:divide-x divide-hairline/5">
            <PeriodSection kind="month" period={results?.month} gained={results?.month.gained} bonus={formatRushBonus(results?.month.bonus)} />
            <PeriodSection kind="year" period={results?.year} />
        </div>
    )
}
