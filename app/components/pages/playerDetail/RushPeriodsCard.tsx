import type { RushUser, RushUserYear } from '@/app/utils/api'
import { formatRush } from '@/app/utils/rush'
import { formatRushGain, formatRushPeriod } from './rushResults'

interface RushPeriodsCardProps {
    results: RushUser | undefined
    loading: boolean
    error: string | null
}

interface PeriodStat {
    label: string
    value: string | null
}

function periodStats(period: RushUserYear | undefined): PeriodStat[] {
    return [
        { label: 'Score', value: period ? formatRush(period.score) : null },
        { label: 'Rank', value: period ? (period.rank === null ? '—' : `#${formatRush(period.rank)}`) : null },
        { label: 'Maps counted', value: period ? formatRush(period.maps_counted) : null },
    ]
}

function PeriodSection({ title, period, stats }: { title: string; period: string; stats: PeriodStat[] }) {
    return (
        <section aria-label={title} className="p-4 space-y-3">
            <h2 className="flex items-baseline gap-2 text-sm font-semibold text-foreground">
                {title}
                <span className="text-xs font-normal text-muted-foreground">{period}</span>
            </h2>
            <dl className="grid grid-cols-2 gap-2">
                {stats.map(({ label, value }) => (
                    <div key={label} className="px-3 py-2 rounded-md bg-hairline/[0.02] border border-hairline/5">
                        <dt className="text-[10px] uppercase tracking-wider text-muted-foreground leading-tight">{label}</dt>
                        <dd className="mt-0.5 font-mono tabular-nums font-bold text-base leading-tight text-foreground">
                            {value ?? <span className="block h-5 w-14 bg-hairline/5 rounded animate-pulse" />}
                        </dd>
                    </div>
                ))}
            </dl>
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
    const gained = { label: 'Rating gained', value: results ? formatRushGain(results.month.gained) : null }
    return (
        <div className="bg-card/30 border border-hairline/5 rounded-xl grid grid-cols-1 sm:grid-cols-2 max-sm:divide-y sm:divide-x divide-hairline/5">
            <PeriodSection title="This month" period={formatRushPeriod(results?.month.key ?? '')} stats={[...periodStats(results?.month), gained]} />
            <PeriodSection title="This year" period={formatRushPeriod(results?.year.key ?? '')} stats={periodStats(results?.year)} />
        </div>
    )
}
