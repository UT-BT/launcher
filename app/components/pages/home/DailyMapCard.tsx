import { useEffect, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { UserProfile } from '@/app/utils/api'
import type { DailyMapRow } from '@/app/utils/dailyMapApi'
import { DailyMapCountdown } from '@/app/components/dailyMap/DailyMapCountdown'
import { DailyMapGoalProgress } from '@/app/components/dailyMap/DailyMapGoalProgress'
import { DailyMapOwnStatus } from '@/app/components/dailyMap/DailyMapOwnStatus'
import { PlayButton } from '@/app/components/dailyMap/PlayButton'
import { RatingPrompt } from '@/app/components/dailyMap/RatingPrompt'
import { UnverifiedMark } from '@/app/components/dailyMap/UnverifiedMark'
import { useDailyMapToday, type DailyMapTodayCache } from '@/app/components/dailyMap/useDailyMapToday'
import { useDayOver } from '@/app/components/dailyMap/useServerClock'
import { DayCard } from '@/app/components/pages/dailyMap/DayCard'
import { PlaceLink } from '@/app/components/pages/dailyMap/PlaceLink'
import { tabParams } from '@/app/components/pages/dailyMap/tabs'
import { CapTimeLink } from '@/app/components/shared/CapTimeLink'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { dailyMapCard, markReviewed } from './dailyMapCardView'
import { SpotlightSection, type SectionAccent } from './SpotlightSection'

interface DailyMapCardProps {
    accent: SectionAccent
    userProfile: UserProfile | undefined
    cache: DailyMapTodayCache | null | undefined
    onCacheChange: (cache: DailyMapTodayCache | null) => void
    refreshCount: number
    onMapSelect?: (mapName: string) => void
    onReviewed: () => void
    placeholder: ReactNode
    className: string
}

export function DailyMapCard({ accent, userProfile, cache, onCacheChange, refreshCount, onMapSelect, onReviewed, placeholder, className }: DailyMapCardProps) {
    const accessToken = userProfile?.accessToken ?? ''
    const viewerId = userProfile?.id != null ? String(userProfile.id) : null
    const { today, clockOffsetMs, failed } = useDailyMapToday({ accessToken, viewerId, cache: cache ?? null, onCacheChange, refreshCount })
    const dayOver = useDayOver(today?.next_starts_at, clockOffsetMs)
    const unavailable = failed && !today

    useEffect(() => {
        if (unavailable) onCacheChange(null)
    }, [unavailable, onCacheChange])

    if (!today) return cache === null ? null : placeholder

    const card = dailyMapCard(today, dayOver)
    if (!card) return null

    const { day, live, me, top, warning } = card
    const countdown = <DailyMapCountdown until={today.next_starts_at} clockOffsetMs={clockOffsetMs} className="font-bold text-foreground" />

    const handleReviewed = () => {
        if (cache) onCacheChange(markReviewed(cache))
        onReviewed()
    }

    return (
        <SpotlightSection title="Map of the Day" accent={accent} className={cn('[&>section]:grow', className)}>
            <DayCard day={day} onMapSelect={mapName => onMapSelect?.(mapName)}>
                <div className="grid gap-4 xl:grid-cols-2 xl:gap-6">
                    <div className="min-w-0 space-y-3">
                        {live ? (
                            <p className="text-sm text-muted-foreground">Next map in {countdown}</p>
                        ) : (
                            <p role="status" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                                This Map of the Day was cancelled. The next map comes in {countdown}
                            </p>
                        )}
                        <DailyMapGoalProgress goal={day.goal} />
                        {me && <DailyMapOwnStatus me={me} day={day} />}
                        {warning && (
                            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">{warning}</p>
                        )}
                        <div className="flex flex-col gap-3 empty:hidden">
                            {live && <PlayButton day={day} userProfile={userProfile} />}
                            {me && <RatingPrompt day={day} me={me} accessToken={accessToken} onReviewed={handleReviewed} />}
                        </div>
                    </div>
                    <div className="min-w-0 space-y-2">
                        <TopThree rows={top} live={live} viewerId={viewerId} />
                        <PlaceLink
                            params={tabParams('today')}
                            className="inline-flex h-8 touch:h-11 items-center gap-2 rounded-md border border-hairline/5 bg-hairline/5 px-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
                        >
                            Full Leaderboard <ChevronRight className="size-3" />
                        </PlaceLink>
                    </div>
                </div>
            </DayCard>
        </SpotlightSection>
    )
}

function TopThree({ rows, live, viewerId }: { rows: DailyMapRow[]; live: boolean; viewerId: string | null }) {
    if (rows.length === 0) {
        return <p className="text-sm text-muted-foreground">{live ? 'Nobody has done it yet. Be the first!' : 'Nobody did it before the cancel.'}</p>
    }
    return (
        <ol aria-label="Top 3" className="divide-y divide-hairline/5 rounded-xl border border-hairline/5 bg-card/30 px-3">
            {rows.map(row => (
                <li key={row.user_id} className="flex min-h-11 items-center gap-3 py-1">
                    <span className="shrink-0 font-mono text-sm tabular-nums text-muted-foreground">#{row.place}</span>
                    <PlayerInfo
                        userId={row.user_id}
                        alias={row.alias}
                        title={row.active_title}
                        size="sm"
                        highlight={row.user_id === viewerId}
                        showYouBadge={row.user_id === viewerId}
                        className="touch:min-h-11"
                    />
                    <span className="ml-auto flex shrink-0 flex-col-reverse items-end sm:flex-row sm:items-center sm:gap-2">
                        {!row.verified && <UnverifiedMark />}
                        <CapTimeLink
                            capId={row.cap_id}
                            seconds={row.cap_time_seconds}
                            className="inline-flex items-center touch:min-h-11 font-mono text-sm font-bold tabular-nums text-foreground"
                        />
                    </span>
                </li>
            ))}
        </ol>
    )
}
