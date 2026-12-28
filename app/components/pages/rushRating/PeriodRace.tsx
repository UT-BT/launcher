import { useCallback } from 'react'
import { Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { RushKind, RushRace } from '@/app/utils/api'
import { RUSH_KIND_LABELS } from '@/app/utils/rush'
import { useDisplayTimezone } from '@/app/utils/timezone'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { fetchPeriodRanking, isMissingPeriod, type RaceRow } from './periodRanking'
import { emptyPeriodMessage, periodStanding, raceResult, type RankedPeriod } from './periodView'
import { cacheOfList } from './rankingView'
import { RushRankingPanel } from './RushRankingPanel'
import type { RushRankingLayout } from './RushRankingTable'
import type { RushList } from './useRushList'
import type { FetchRanking } from './useRushRanking'

interface PeriodRaceProps<Race extends RushRace> {
    kind: RushKind
    race: Race
    rule: string
    periodKey: string
    onMissing: () => void
    layout: RushRankingLayout<RaceRow<Race>>
    list: RushList<RaceRow<Race>, RankedPeriod>
}

export function PeriodRace<Race extends RushRace>({ kind, race, rule, periodKey, onMissing, layout, list }: PeriodRaceProps<Race>) {
    const period = cacheOfList(list.cache, periodKey).about

    const fetchRanking = useCallback<FetchRanking<RaceRow<Race>, RankedPeriod>>(
        (accessToken, params, signal) => fetchPeriodRanking(accessToken, periodKey, race, params, signal).catch((error: unknown) => {
            if (!signal.aborted && isMissingPeriod(error)) onMissing()
            throw error
        }),
        [periodKey, race, onMissing],
    )

    return (
        <section aria-label={RUSH_KIND_LABELS[kind]} className="flex min-w-0 flex-col gap-4">
            <div>
                <h3 className="text-base font-semibold text-foreground">{RUSH_KIND_LABELS[kind]}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{rule}</p>
            </div>
            {period && <PeriodStandingLine kind={kind} period={period} viewerId={list.viewerId} />}
            <RushRankingPanel
                listId={periodKey}
                layout={layout}
                list={list}
                fetchRanking={fetchRanking}
                emptyMessage={period ? emptyPeriodMessage(race, period.state) : undefined}
            />
        </section>
    )
}

interface PeriodStandingLineProps {
    kind: RushKind
    period: RankedPeriod
    viewerId: string | null
}

function PeriodStandingLine({ kind, period, viewerId }: PeriodStandingLineProps) {
    const standing = periodStanding(period, useDisplayTimezone())

    if (standing.state === 'open') {
        return <p className="rounded-xl border border-hairline/5 bg-card/30 px-4 py-3 text-sm text-foreground">Ends on {standing.endsAt}.</p>
    }

    const { winner } = standing
    const provisional = standing.state === 'provisional'
    return (
        <div className={cn('rounded-xl border bg-card/30 px-4 py-3', provisional ? 'border-dashed border-amber-500/30' : 'border-hairline/10')}>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                {provisional ? (
                    <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-bold text-amber-300">Provisional</span>
                ) : (
                    <Trophy className="size-4 text-yellow-300" aria-hidden />
                )}
                {winner ? provisional ? 'Likely winner' : 'Winner' : provisional ? 'No likely winner' : 'Nobody won this title.'}
            </div>
            {winner && (
                <div className="mt-2 flex items-center justify-between gap-3">
                    <PlayerInfo
                        userId={winner.user_id}
                        alias={winner.alias}
                        title={winner.active_title}
                        highlight={winner.user_id === viewerId}
                        showYouBadge={winner.user_id === viewerId}
                    />
                    <RaceValue kind={kind} value={winner.value} />
                </div>
            )}
            {winner && standing.state === 'provisional' && (
                <p className="mt-2 text-sm text-muted-foreground">The title is awarded on {standing.awardsAt}.</p>
            )}
        </div>
    )
}

export function RaceValue({ kind, value }: { kind: RushKind; value: number }) {
    const result = raceResult(kind, value)
    return (
        <div className="shrink-0 text-right leading-tight">
            <div className="font-mono tabular-nums font-bold text-foreground">{result.value}</div>
            <div className="text-xs text-muted-foreground">{result.unit}</div>
        </div>
    )
}
