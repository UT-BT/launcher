import type { ReactNode } from 'react'
import { Star, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { displayMapName, formatCapTime } from '@/app/utils/format'
import { difficultyBgColor } from '@/app/utils/scoreColors'
import type { DailyMapDay } from '@/app/utils/dailyMapApi'
import { MapNavLink } from '@/app/components/shared/MapNavLink'
import { MetaPill } from '@/app/components/shared/MetaPill'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { DayMapPicture } from './DayMapPicture'
import { DayMarks } from './DayMarks'

interface DayCardProps {
    day: DailyMapDay
    onMapSelect: (mapName: string) => void
    children: ReactNode
}

export function DayCard({ day, onMapSelect, children }: DayCardProps) {
    const { map } = day
    return (
        <section aria-label="The map" className="flex shrink-0 flex-col gap-4 rounded-2xl border border-hairline/10 bg-card/40 p-4 sm:flex-row sm:gap-6">
            <DayMapPicture map={map} size="hero" className="aspect-video w-full rounded-xl sm:w-64" />
            <div className="min-w-0 flex-1 space-y-4">
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h2 className="min-w-0 max-w-full text-2xl font-bold leading-tight text-foreground">
                            <MapNavLink
                                mapName={map.name}
                                onMapSelect={onMapSelect}
                                className="inline-flex max-w-full items-center touch:min-h-11 text-left break-all cursor-pointer hover:underline underline-offset-2"
                            >
                                {displayMapName(map.name)}
                            </MapNavLink>
                        </h2>
                        <DayMarks day={day} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {map.difficulty > 0 && (
                            <MetaPill label="Difficulty">
                                <span className={cn('inline-flex size-4 items-center justify-center rounded text-[10px] font-bold text-foreground', difficultyBgColor(map.difficulty))}>
                                    {map.difficulty}
                                </span>
                            </MetaPill>
                        )}
                        <MetaPill icon={Star} label="Rating" value={map.rating === null ? 'Not rated yet' : `${map.rating.toFixed(1)} (${map.reviews})`} />
                        {(map.author_id || map.author) && (
                            <span className="inline-flex min-w-0 max-w-full items-center gap-2 text-xs text-muted-foreground">
                                By <PlayerInfo userId={map.author_id ?? undefined} alias={map.author} size="sm" className="touch:min-h-11" />
                            </span>
                        )}
                        {map.world_record !== null && <MetaPill icon={Trophy} label="World record" value={formatCapTime(map.world_record)} />}
                    </div>
                </div>
                {children}
            </div>
        </section>
    )
}
