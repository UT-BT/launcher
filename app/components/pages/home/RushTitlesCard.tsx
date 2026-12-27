import { useEffect, useRef } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/app/components/ui/button'
import { NavLink } from '@/app/components/navigation/NavLink'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { pathToNav } from '@/app/components/navigation/routes'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { useDisplayTimezone } from '@/app/utils/timezone'
import { SpotlightSection, type SectionAccent } from './SpotlightSection'
import { awardTimeLabel, loadRushTitles, rushTitleRows, type RushTitleRow, type RushTitles } from './rushTitles'

const PAST_WINNERS = pathToNav('/rush-rating', '?tab=winners')

interface RushTitlesCardProps {
    accent: SectionAccent
    accessToken?: string
    viewerId?: string | number | null
    refreshKey: number
    titles: RushTitles | null
    onTitlesLoaded: (titles: RushTitles) => void
}

export function RushTitlesCard({ accent, accessToken = '', viewerId, refreshKey, titles, onTitlesLoaded }: RushTitlesCardProps) {
    const { navigate } = useNavigation()
    const timezone = useDisplayTimezone()
    const shownTitles = useRef(titles)

    useEffect(() => {
        shownTitles.current = titles
    }, [titles])

    useEffect(() => {
        const controller = new AbortController()
        loadRushTitles(accessToken, shownTitles.current, controller.signal)
            .then(loaded => { if (!controller.signal.aborted) onTitlesLoaded(loaded) })
            .catch(() => undefined)
        return () => controller.abort()
    }, [accessToken, refreshKey, onTitlesLoaded])

    const rows = titles ? rushTitleRows(titles) : []
    if (rows.length === 0) return null

    const awardTime = awardTimeLabel(titles?.awardsAt ?? null, timezone)

    return (
        <SpotlightSection title="Rusher of the Month" accent={accent}>
            <ul aria-label="Rush titles" className="flex flex-wrap gap-2">
                {rows.map(row => (
                    <RushTitleTile key={row.kind} row={row} isViewer={viewerId != null && String(viewerId) === row.player.user_id} />
                ))}
            </ul>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                {awardTime && <p className="text-xs text-muted-foreground">The titles are awarded on {awardTime}.</p>}
                <Button asChild variant="ghost" size="sm" className="ml-auto h-7 touch:h-11 shrink-0 gap-2 border border-hairline/5 bg-hairline/5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground">
                    <NavLink view={PAST_WINNERS.view} params={PAST_WINNERS.params} onActivate={() => navigate(PAST_WINNERS.view, PAST_WINNERS.params)}>
                        Past Winners <ChevronRight className="size-3" />
                    </NavLink>
                </Button>
            </div>
        </SpotlightSection>
    )
}

function RushTitleTile({ row, isViewer }: { row: RushTitleRow; isViewer: boolean }) {
    return (
        <li className={cn(
            'flex min-w-0 flex-1 basis-64 flex-col gap-3 rounded-xl border border-hairline/5 bg-card/30 px-4 py-3',
            row.provisional && 'border-dashed border-amber-500/30',
        )}>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-foreground">{row.title}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">{row.period}</p>
                </div>
                {row.provisional && (
                    <span className="shrink-0 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        Provisional
                    </span>
                )}
            </div>
            <div className="flex items-center justify-between gap-3">
                <PlayerInfo
                    userId={row.player.user_id}
                    alias={row.player.alias}
                    title={row.player.active_title}
                    highlight={isViewer}
                    showYouBadge={isViewer}
                />
                <div className="shrink-0 text-right">
                    <div className="font-mono text-lg font-bold leading-tight tabular-nums text-foreground">{row.value}</div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{row.unit}</div>
                </div>
            </div>
        </li>
    )
}
