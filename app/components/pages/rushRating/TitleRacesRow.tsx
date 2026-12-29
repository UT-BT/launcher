import { useEffect } from 'react'
import { Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatRush, RUSH_KIND_LABELS } from '@/app/utils/rush'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { NavLink } from '@/app/components/navigation/NavLink'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { formatRushPeriod } from '@/app/components/pages/playerDetail/rushResults'
import { KIND_LOOKS } from './kindLook'
import { raceResult } from './periodView'
import { timeLeft } from './raceClock'
import type { RushTabProps } from './RushRatingPage.types'
import { rushTabParams } from './tabs'
import { loadTitleRaces, type TitleRace } from './titleRaces'

export function TitleRacesRow({ accessToken, viewerId, caches, onCachesChange, refresh }: RushTabProps) {
    useEffect(() => {
        const controller = new AbortController()
        void loadTitleRaces(accessToken, controller.signal).then(races => {
            if (!controller.signal.aborted) onCachesChange(prev => ({ ...prev, races }))
        })
        return () => controller.abort()
    }, [accessToken, onCachesChange, refresh.count])

    const { races } = caches
    if (races?.length === 0) return null

    return (
        <section aria-label="Title races" className="grid shrink-0 gap-3 lg:grid-cols-3">
            {races
                ? races.map(race => <RaceCard key={race.kind} race={race} viewerId={viewerId} />)
                : [0, 1, 2].map(index => <div key={index} aria-hidden className="h-40 animate-pulse rounded-2xl bg-hairline/5" />)}
        </section>
    )
}

function RaceCard({ race, viewerId }: { race: TitleRace; viewerId: string | null }) {
    const { navigate } = useNavigation()
    const { kind, leader, chaser, viewerRank } = race
    const look = KIND_LOOKS[kind]
    const Icon = look.icon
    const left = timeLeft(race.endsAt, Date.now())
    const result = raceResult(kind, leader.value)
    const params = rushTabParams(kind === 'year' ? 'year' : 'month')
    const viewerLeads = leader.player.user_id === viewerId

    return (
        <article className={cn('flex min-w-0 flex-col gap-3 rounded-2xl border bg-card/40 rush-wash-corner p-4', look.border, look.wash)}>
            <header className="flex items-center gap-2.5">
                <h2 className="min-w-0 flex-1">
                    <NavLink
                        view="rush-rating"
                        params={params}
                        onActivate={() => navigate('rush-rating', params)}
                        className="group flex touch:min-h-11 cursor-pointer items-center gap-2.5 leading-tight"
                    >
                        <span aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-lg', look.badge)}>
                            <Icon className="size-4" />
                        </span>
                        <span className="min-w-0">
                            <span className={cn('block truncate text-sm font-semibold underline-offset-4 group-hover:underline', look.text)}>{RUSH_KIND_LABELS[kind]}</span>
                            <span className="block text-xs text-muted-foreground">{formatRushPeriod(race.periodKey)}</span>
                        </span>
                    </NavLink>
                </h2>
                {left && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium tabular-nums text-foreground">
                        <Clock className="size-3.5 text-muted-foreground" aria-hidden />
                        {left} left
                    </span>
                )}
            </header>

            <div className="flex items-center justify-between gap-3">
                <PlayerInfo
                    userId={leader.player.user_id}
                    alias={leader.player.alias}
                    title={leader.player.active_title}
                    size="lg"
                    highlight={viewerLeads}
                    showYouBadge={viewerLeads}
                />
                <span className="shrink-0 text-right">
                    <span className="block font-pickban text-3xl font-black italic leading-none tabular-nums text-foreground">{result.value}</span>
                    <span className="mt-1 block text-[10px] uppercase tracking-wider text-muted-foreground">{result.unit}</span>
                </span>
            </div>

            {(chaser || viewerRank !== null) && (
                <footer className="mt-auto flex items-center justify-between gap-3 border-t border-hairline/5 pt-3 text-xs text-muted-foreground">
                    {chaser && (
                        <span className="flex min-w-0 items-center gap-2">
                            <span className="font-mono font-bold tabular-nums">#2</span>
                            <PlayerInfo userId={chaser.player.user_id} alias={chaser.player.alias} size="sm" />
                            <span className="shrink-0 font-mono tabular-nums">−{formatRush(leader.value - chaser.value)}</span>
                        </span>
                    )}
                    {viewerRank !== null && !viewerLeads && (
                        <span className="ml-auto shrink-0 font-semibold text-emerald-300">You #{formatRush(viewerRank)}</span>
                    )}
                </footer>
            )}
        </article>
    )
}
