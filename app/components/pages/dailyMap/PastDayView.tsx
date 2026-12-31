import { useMemo } from 'react'
import { ChevronLeft } from 'lucide-react'
import { dailyMapDayLabel } from '@/app/utils/dailyMap'
import { DailyMapGoalProgress } from '@/app/components/dailyMap/DailyMapGoalProgress'
import type { DailyMapTabProps } from './DailyMapPage.types'
import { DayCard } from './DayCard'
import { MissingPlace } from './MissingPlace'
import { isDay } from './pastView'
import { PlaceLink } from './PlaceLink'
import { dayLayout } from './rankingLayouts'
import { RankingPanel } from './RankingPanel'
import { fetchDayRanking } from './rankings'
import { tabParams } from './tabs'
import { useDailyMapList } from './useDailyMapList'
import { useMissingPlace } from './useMissingPlace'

type PastDayViewProps = DailyMapTabProps & { day: string }

export function PastDayView(props: PastDayViewProps) {
    return isDay(props.day) ? <OpenedDay key={props.day} {...props} /> : <MissingDay />
}

function OpenedDay({ day: key, ...props }: PastDayViewProps) {
    const list = useDailyMapList(props, 'day')
    const fetchDay = useMemo(() => fetchDayRanking(key), [key])
    const { missing, fetchRanking } = useMissingPlace(fetchDay, key, props.refreshCount)
    const day = list.cache.listId === key ? list.cache.about : null

    const winner = list.cache.listId === key ? list.cache.rows.find(row => row.place === 1 && row.verified) : undefined
    const layout = useMemo(() => dayLayout(winner?.cap_time_seconds), [winner?.cap_time_seconds])

    if (missing) return <MissingDay />

    return (
        <>
            <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
                <PlaceLink
                    params={tabParams('past')}
                    className="inline-flex h-9 touch:h-11 items-center gap-1 rounded-md border border-hairline/10 bg-card/50 px-3 text-sm font-medium text-foreground transition-colors hover:border-hairline/20 cursor-pointer"
                >
                    <ChevronLeft className="size-4" aria-hidden />
                    All past maps
                </PlaceLink>
                <p className="text-lg font-semibold text-foreground">{dailyMapDayLabel(key)}</p>
            </div>
            {day && (
                <DayCard day={day} onMapSelect={props.onMapSelect}>
                    <DailyMapGoalProgress goal={day.goal} />
                </DayCard>
            )}
            <RankingPanel
                listId={key}
                list={list}
                fetchRanking={fetchRanking}
                layout={layout}
                heading={<h2 className="text-lg font-semibold text-foreground">Leaderboard</h2>}
                emptyMessage="Nobody capped this map."
            />
        </>
    )
}

function MissingDay() {
    return <MissingPlace linkText="All past maps" linkParams={tabParams('past')}>There is no Map of the Day to show for this date.</MissingPlace>
}
