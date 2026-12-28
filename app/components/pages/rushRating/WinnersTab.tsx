import { cn } from '@/lib/utils'
import type { RushAwardedPeriod, RushHolder, RushKind, RushPeriodWinner } from '@/app/utils/api'
import { RUSH_KIND_LABELS } from '@/app/utils/rush'
import { fetchRushWinners } from '@/app/utils/rushApi'
import { useDisplayTimezone } from '@/app/utils/timezone'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { formatRushPeriod } from '@/app/components/pages/playerDetail/rushResults'
import { KIND_LOOKS } from './kindLook'
import { RaceValue } from './PeriodRace'
import { awardedWinners, firstAwardTime, raceResult } from './periodView'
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
                        {holders.map(holder => <HolderCard key={holder.kind} holder={holder} own={holder.user_id === props.viewerId} />)}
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
                    <ul aria-busy={ranking.turningPage} className={cn('grid gap-3 transition-opacity sm:grid-cols-2 xl:grid-cols-3', ranking.turningPage && 'opacity-60')}>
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

function HolderCard({ holder, own }: { holder: RushHolder; own: boolean }) {
    const look = KIND_LOOKS[holder.kind]
    const Icon = look.icon
    const result = raceResult(holder.kind, holder.value)
    return (
        <li className={cn(
            'relative isolate flex min-w-0 flex-col items-center overflow-hidden rounded-2xl border bg-card/40 rush-wash-down px-4 py-6 text-center',
            look.border,
            look.wash,
        )}>
            <Icon aria-hidden className={cn('pointer-events-none absolute -right-6 -top-6 -z-10 size-36 opacity-10', look.text)} />
            <h3 className={cn('text-sm font-bold', look.text)}>{RUSH_KIND_LABELS[holder.kind]}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{formatRushPeriod(holder.period)}</p>
            <PlayerInfo userId={holder.user_id} alias={holder.alias} title={holder.title} size="xl" presentation="avatar" avatarPx={88} className="mt-4" />
            <PlayerInfo
                userId={holder.user_id}
                alias={holder.alias}
                title={holder.active_title}
                size="xl"
                layout="vertical"
                presentation="name"
                highlight={own}
                showYouBadge={own}
                className="mt-3 max-w-full"
            />
            <span className={cn('mt-3 font-pickban text-4xl font-black italic leading-none tabular-nums', look.text)}>{result.value}</span>
            <span className="mt-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{result.unit}</span>
        </li>
    )
}

function AwardedPeriod({ period, viewerId }: { period: RushAwardedPeriod; viewerId: string | null }) {
    const year = period.kind === 'year'
    return (
        <li className={cn(
            'flex min-w-0 flex-col gap-4 rounded-2xl border bg-card/40 p-4',
            year ? 'border-red-500/25 rush-wash-corner rush-tone-year' : 'border-hairline/8',
        )}>
            <h3 className="font-pickban text-2xl font-black uppercase italic leading-none text-foreground">{formatRushPeriod(period.key)}</h3>
            {awardedWinners(period).map(({ kind, winner }) => <Winner key={kind} kind={kind} winner={winner} viewerId={viewerId} />)}
        </li>
    )
}

const WINNER_SIZE = { month: 'lg', rising: 'md', year: 'xl' } as const

interface WinnerProps {
    kind: RushKind
    winner: RushPeriodWinner | undefined
    viewerId: string | null
}

function Winner({ kind, winner, viewerId }: WinnerProps) {
    const look = KIND_LOOKS[kind]
    const Icon = look.icon
    return (
        <div className="min-w-0 space-y-2">
            <p className={cn('flex items-center gap-1.5 text-xs font-semibold', look.text)}>
                <Icon className="size-3.5 shrink-0" aria-hidden />
                {RUSH_KIND_LABELS[kind]}
            </p>
            {winner ? (
                <div className="flex items-center justify-between gap-3">
                    <PlayerInfo
                        userId={winner.user_id}
                        alias={winner.alias}
                        title={winner.active_title}
                        size={WINNER_SIZE[kind]}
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
