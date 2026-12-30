import { cn } from '@/lib/utils'
import { dailyMapDayLabel } from '@/app/utils/dailyMap'
import type { DailyMapPastDay } from '@/app/utils/dailyMapApi'
import { displayMapName } from '@/app/utils/format'
import { UnverifiedMark } from '@/app/components/dailyMap/UnverifiedMark'
import { CapTimeLink } from '@/app/components/shared/CapTimeLink'
import { MapNavLink } from '@/app/components/shared/MapNavLink'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { RushListPaging, RushLoadError, RushRefreshError } from '@/app/components/pages/rushRating/RushListParts'
import { RushTabLoading } from '@/app/components/pages/rushRating/RushTabLoading'
import { useRushRanking } from '@/app/components/pages/rushRating/useRushRanking'
import type { DailyMapTabProps } from './DailyMapPage.types'
import { DayMapPicture } from './DayMapPicture'
import { DayMarks } from './DayMarks'
import { ownResult, playersText, winnerText } from './pastView'
import { PlaceLink } from './PlaceLink'
import { fetchPastDays } from './rankings'
import { pastDayParams } from './tabs'
import { useDailyMapList } from './useDailyMapList'

export function PastTab(props: DailyMapTabProps) {
    const list = useDailyMapList(props, 'past')
    const ranking = useRushRanking({ listId: 'past', list, fetchRanking: fetchPastDays })
    const { cache, status } = ranking

    return (
        <>
            {ranking.refreshFailed && <RushRefreshError>The past maps could not be refreshed.</RushRefreshError>}
            {status === 'loading' ? (
                <RushTabLoading label="Loading past maps" />
            ) : status === 'error' ? (
                <RushLoadError onRetry={ranking.retry}>The past maps could not be loaded.</RushLoadError>
            ) : status === 'rows' ? (
                <ul aria-label="Past maps" aria-busy={ranking.turningPage} className={cn('grid gap-3 transition-opacity sm:grid-cols-2 xl:grid-cols-3', ranking.turningPage && 'opacity-60')}>
                    {cache.rows.map(past => <PastDay key={past.day.day} past={past} viewerId={props.viewerId} onMapSelect={props.onMapSelect} />)}
                </ul>
            ) : (
                <p className="rounded-xl border border-hairline/5 bg-card/30 px-4 py-16 text-center text-muted-foreground">
                    The first Map of the Day shows here once its day is over.
                </p>
            )}
            <RushListPaging ranking={ranking} state={list.state} onStateChange={list.onStateChange} />
        </>
    )
}

interface PastDayProps {
    past: DailyMapPastDay
    viewerId: string | null
    onMapSelect: (mapName: string) => void
}

function PastDay({ past, viewerId, onMapSelect }: PastDayProps) {
    const { day, winner, me } = past
    const label = dailyMapDayLabel(day.day)
    const own = ownResult(me)
    const noWinner = winnerText(past)
    return (
        <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-hairline/10 bg-card/40 p-4">
            <div className="flex min-w-0 gap-3">
                <DayMapPicture map={day.map} size="card" className="size-16 rounded-lg" />
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {label}
                        <DayMarks day={day} />
                    </div>
                    <h2 className="min-w-0 font-semibold text-foreground">
                        <MapNavLink
                            mapName={day.map.name}
                            onMapSelect={onMapSelect}
                            className="inline-flex max-w-full items-center touch:min-h-11 text-left break-all cursor-pointer hover:underline underline-offset-2"
                        >
                            {displayMapName(day.map.name)}
                        </MapNavLink>
                    </h2>
                </div>
            </div>
            {winner ? (
                <div className="flex items-center justify-between gap-3">
                    <PlayerInfo
                        userId={winner.user_id}
                        alias={winner.alias}
                        title={winner.active_title}
                        highlight={winner.user_id === viewerId}
                        showYouBadge={winner.user_id === viewerId}
                        className="touch:min-h-11"
                    />
                    <div className="flex shrink-0 flex-col items-end gap-1">
                        <CapTimeLink
                            capId={winner.cap_id}
                            seconds={winner.cap_time_seconds}
                            className="inline-flex items-center touch:min-h-11 font-mono tabular-nums font-bold text-foreground"
                        />
                        <UnverifiedMark row={winner} />
                    </div>
                </div>
            ) : noWinner && (
                <p className="text-sm text-muted-foreground">{noWinner}</p>
            )}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
                <span className="tabular-nums text-muted-foreground">
                    {playersText(day)}{own && ` · ${own}`}
                </span>
                <PlaceLink
                    params={pastDayParams(day.day)}
                    ariaLabel={`Leaderboard of ${label}`}
                    className="inline-flex h-9 touch:h-11 items-center rounded-md border border-hairline/10 bg-card/50 px-4 font-medium text-foreground transition-colors hover:border-hairline/20 cursor-pointer"
                >
                    Leaderboard
                </PlaceLink>
            </div>
        </li>
    )
}
