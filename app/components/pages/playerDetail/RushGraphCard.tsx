import { lazy, Suspense, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { fetchRushUserHistory, type RushUserHistory } from '@/app/utils/api'
import { useAsync } from '@/app/hooks/useAsync'
import { useNavState } from '@/app/components/navigation/useNavState'
import { RUSH_HISTORY_RANGES, rushHistoryPoints, type RushHistoryRange } from './rushHistory'

const RushHistoryChart = lazy(() => import('./RushHistoryChart'))

const CHART_PLACEHOLDER = <div className="h-full rounded bg-hairline/5 animate-pulse" />

interface RushGraphCardProps {
    accessToken: string
    userId: string | number
    tabsSlot?: React.ReactNode
}

export function RushGraphCard({ accessToken, userId, tabsSlot }: RushGraphCardProps) {
    const [range, setRange] = useNavState<RushHistoryRange>('rush.range', '1y')
    const { data, loading, error } = useAsync<RushUserHistory>(
        signal => fetchRushUserHistory(accessToken, userId, signal),
        [accessToken, userId],
        { errorMessage: 'Failed to load the rating history.' },
    )
    const points = useMemo(() => rushHistoryPoints(data?.days ?? [], range), [data, range])

    return (
        <section aria-label="Rush Rating over time" className="bg-card/30 border border-hairline/5 rounded-xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-hairline/5">{tabsSlot}</div>
            <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-3 gap-y-2 flex-wrap">
                    <h2 className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Rush Rating</h2>
                    <div role="group" aria-label="Period" className="flex items-center gap-1">
                        {RUSH_HISTORY_RANGES.map(({ value, label }) => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={range === value}
                                onClick={() => setRange(value)}
                                className={cn(
                                    'h-7 px-3 rounded-md text-xs font-medium border transition-colors cursor-pointer touch:h-11 touch:min-w-11',
                                    range === value
                                        ? 'bg-accent-500/20 border-accent-500/50 text-accent-200'
                                        : 'bg-card/50 border-hairline/10 text-muted-foreground hover:text-foreground hover:border-hairline/20',
                                )}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="h-56">
                    {loading ? CHART_PLACEHOLDER : error || points.length === 0 ? (
                        <div className={cn('flex h-full items-center justify-center text-sm', error ? 'text-red-400' : 'text-muted-foreground')}>
                            {error ?? 'No rating history yet.'}
                        </div>
                    ) : (
                        <Suspense fallback={CHART_PLACEHOLDER}>
                            <RushHistoryChart points={points} />
                        </Suspense>
                    )}
                </div>
            </div>
        </section>
    )
}
