import { useAsync } from '@/app/hooks/useAsync'
import { NavLink } from '@/app/components/navigation/NavLink'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { loadDailyMapDays, type DailyMapDayView } from './dailyMapDays'

interface DailyMapDaysCardProps {
    accessToken: string
    mapName: string
    currentUserId?: string | number
    refreshKey: number
}

export function DailyMapDaysCard({ accessToken, mapName, currentUserId, refreshKey }: DailyMapDaysCardProps) {
    const { navigate } = useNavigation()
    const { data: days = [] } = useAsync<DailyMapDayView[]>(
        signal => loadDailyMapDays(accessToken, mapName, signal),
        [accessToken, mapName, refreshKey],
    )
    if (days.length === 0) return null
    return (
        <section aria-label="Map of the Day" className="rounded-xl border border-hairline/5 bg-card/30 p-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">
                <NavLink view="map-of-the-day" onActivate={() => navigate('map-of-the-day')} className="inline-flex touch:min-h-11 items-center underline-offset-4 hover:underline cursor-pointer">
                    Map of the Day
                </NavLink>
            </h2>
            <ul className="space-y-2">
                {days.map(({ day, label, players, today, winner }) => {
                    const own = winner !== null && winner.user_id === String(currentUserId)
                    return (
                        <li key={day} className="rounded-lg border border-hairline/5 bg-hairline/[0.02] px-3 py-2">
                            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                <span className="inline-flex items-center gap-2">
                                    <time dateTime={day} className="font-semibold text-foreground">{label}</time>
                                    {today && <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-bold text-emerald-300">Today</span>}
                                </span>
                                <span className="tabular-nums">{players}</span>
                            </div>
                            {winner && (
                                <div className="mt-2 flex items-center justify-between gap-3">
                                    <span className="shrink-0 text-xs text-muted-foreground">Winner</span>
                                    <PlayerInfo
                                        userId={winner.user_id}
                                        alias={winner.alias}
                                        title={winner.active_title}
                                        size="sm"
                                        highlight={own}
                                        showYouBadge={own}
                                        className="touch:min-h-11"
                                    />
                                </div>
                            )}
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}
