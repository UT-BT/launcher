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
    aside?: ReactNode
    below?: ReactNode
}

export function DayCard({ day, onMapSelect, children, aside, below }: DayCardProps) {
    const { map } = day
    return (
        <section aria-label="The map" className="shrink-0 rounded-2xl border border-hairline/10 bg-card/40 p-4">
            <div
                className={cn(
                    'grid grid-cols-[6rem_minmax(0,1fr)] grid-rows-[auto_1fr] gap-x-4 gap-y-3 sm:grid-cols-[17rem_minmax(0,1fr)] sm:gap-x-6',
                    aside && 'xl:grid-cols-[17rem_minmax(0,1fr)_minmax(0,1fr)]',
                )}
            >
                <DayMapPicture map={map} size="hero" className="aspect-square w-full self-start rounded-xl sm:row-span-2" />
                <div className="min-w-0 space-y-2 self-center sm:self-start">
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
                    {(map.author_id || map.author) && (
                        <div className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
                            By <PlayerInfo userId={map.author_id ?? undefined} alias={map.author} title={map.author_title} size="sm" className="touch:min-h-11" />
                        </div>
                    )}
                </div>
                <div className="col-span-full min-w-0 space-y-4 sm:col-span-1 sm:col-start-2">
                    <div className="flex flex-wrap items-center gap-2">
                        {map.difficulty > 0 && (
                            <MetaPill label="Difficulty">
                                <span className={cn('inline-flex size-4 items-center justify-center rounded text-[10px] font-bold text-foreground', difficultyBgColor(map.difficulty))}>
                                    {map.difficulty}
                                </span>
                            </MetaPill>
                        )}
                        <MetaPill icon={Star} label="Rating" value={map.rating === null ? 'Not rated yet' : `${map.rating.toFixed(1)} (${map.reviews})`} />
                        {map.world_record !== null && <MetaPill icon={Trophy} label="World record" value={formatCapTime(map.world_record)} />}
                    </div>
                    {children}
                </div>
                {below && <div className="col-span-full min-w-0 space-y-3 empty:hidden sm:mt-1">{below}</div>}
                {aside && <div className="col-span-full min-w-0 space-y-2 xl:col-span-1 xl:col-start-3 xl:row-span-2 xl:row-start-1">{aside}</div>}
            </div>
        </section>
    )
}
