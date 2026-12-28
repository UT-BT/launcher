import { cn } from '@/lib/utils'
import type { RushAwardedPeriod, RushHolder, RushKind, RushPeriodWinner } from '@/app/utils/api'
import { RUSH_KIND_LABELS } from '@/app/utils/rush'
import { fetchRushWinners } from '@/app/utils/rushApi'
import { useDisplayTimezone } from '@/app/utils/timezone'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { formatRushPeriod } from '@/app/components/pages/playerDetail/rushResults'
import { RaceValue } from './PeriodRace'
import { awardedWinners, firstAwardTime } from './periodView'
import { RushListPaging, RushLoadError, RushRefreshError } from './RushListParts'
import type { RushTabProps } from './RushRatingPage.types'
import { RushTabLoading } from './RushTabLoading'
import { useRushList } from './useRushList'
import { useRushRanking, type FetchRanking } from './useRushRanking'

const fetchAwardedPeriods: FetchRanking<RushAwardedPeriod, RushHolder[]> = async (accessToken, { limit, offset }, signal) => {
    const { holders, periods, total } = await fetchRushWinners(accessToken, { limit, offset }, signal)
    return { calculated_at: null, total, rows: periods, me: null, about: holders }
}

export function WinnersTab(props: RushTabProps) {
    const list = useRushList(props, 'winners')
    const ranking = useRushRanking({ listId: 'winners', list, fetchRanking: fetchAwardedPeriods })
    const timezone = useDisplayTimezone()
    const { cache, status } = ranking
    const holders = cache.about ?? []

    return (
        <>
            {ranking.refreshFailed && <RushRefreshError>The past winners could not be refreshed.</RushRefreshError>}

            {holders.length > 0 && (
                <section aria-labelledby="rush-holders" className="space-y-3 shrink-0">
                    <h2 id="rush-holders" className="text-lg font-semibold text-foreground">Current holders</h2>
                    <ul className="grid gap-3 lg:grid-cols-3">
                        {holders.map(holder => (
                            <li key={holder.kind} className="min-w-0 rounded-xl border border-accent-500/30 bg-card/50 px-4 py-3">
                                <Winner kind={holder.kind} winner={holder} viewerId={props.viewerId} note={formatRushPeriod(holder.period)} />
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {status === 'loading' ? (
                <RushTabLoading label="Loading past winners" />
            ) : status === 'error' ? (
                <RushLoadError onRetry={ranking.retry}>The past winners could not be loaded.</RushLoadError>
            ) : status === 'rows' ? (
                <section aria-labelledby="rush-awards" className="space-y-3">
                    <h2 id="rush-awards" className="text-lg font-semibold text-foreground">Winners by period</h2>
                    <ul aria-busy={ranking.turningPage} className={cn('space-y-3 transition-opacity', ranking.turningPage && 'opacity-60')}>
                        {cache.rows.map(period => <AwardedPeriod key={period.key} period={period} viewerId={props.viewerId} />)}
                    </ul>
                </section>
            ) : (
                <p className="rounded-xl border border-hairline/5 bg-card/30 px-4 py-16 text-center text-muted-foreground">
                    The first titles are awarded on {firstAwardTime(timezone)}.
                </p>
            )}

            <RushListPaging ranking={ranking} state={list.state} onStateChange={list.onStateChange} />
        </>
    )
}

function AwardedPeriod({ period, viewerId }: { period: RushAwardedPeriod; viewerId: string | null }) {
    const year = period.kind === 'year'
    return (
        <li className={cn(
            'grid gap-x-6 gap-y-4 rounded-xl border bg-card/30 px-4 py-3 lg:items-center',
            year ? 'border-yellow-500/30 lg:grid-cols-[9rem_minmax(0,1fr)]' : 'border-hairline/5 lg:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)]',
        )}>
            <h3 className="font-semibold text-foreground">{formatRushPeriod(period.key)}</h3>
            {awardedWinners(period).map(({ kind, winner }) => <Winner key={kind} kind={kind} winner={winner} viewerId={viewerId} />)}
        </li>
    )
}

interface WinnerProps {
    kind: RushKind
    winner: RushPeriodWinner | undefined
    viewerId: string | null
    note?: string
}

function Winner({ kind, winner, viewerId, note }: WinnerProps) {
    return (
        <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-muted-foreground">
                <span className="font-medium">{RUSH_KIND_LABELS[kind]}</span>
                {note && <span>{note}</span>}
            </div>
            {winner ? (
                <div className="flex items-center justify-between gap-3">
                    <PlayerInfo
                        userId={winner.user_id}
                        alias={winner.alias}
                        title={winner.active_title}
                        highlight={winner.user_id === viewerId}
                        showYouBadge={winner.user_id === viewerId}
                    />
                    <RaceValue kind={kind} value={winner.value} />
                </div>
            ) : (
                <p className="text-sm text-muted-foreground">No winner</p>
            )}
        </div>
    )
}
