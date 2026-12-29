import { useMemo } from 'react'
import type { UserProfile } from '@/app/utils/api'
import type { DailyMapDay, DailyMapViewer } from '@/app/utils/dailyMapApi'
import { formatZoned, useDisplayTimezone } from '@/app/utils/timezone'
import { DailyMapCountdown } from '@/app/components/dailyMap/DailyMapCountdown'
import { DailyMapGoalProgress } from '@/app/components/dailyMap/DailyMapGoalProgress'
import { DailyMapOwnStatus } from '@/app/components/dailyMap/DailyMapOwnStatus'
import { PlayButton } from '@/app/components/dailyMap/PlayButton'
import { RatingPrompt } from '@/app/components/dailyMap/RatingPrompt'
import type { DailyMapTodayResult } from '@/app/components/dailyMap/useDailyMapToday'
import { RushLoadError, RushRefreshError } from '@/app/components/pages/rushRating/RushListParts'
import { RushTabLoading } from '@/app/components/pages/rushRating/RushTabLoading'
import type { DailyMapTabProps } from './DailyMapPage.types'
import { DayCard } from './DayCard'
import { HowItWorks } from './HowItWorks'
import { DAY_LAYOUT } from './rankingLayouts'
import { RankingPanel } from './RankingPanel'
import { fetchDayRanking } from './rankings'
import { todayView } from './todayView'
import { useDailyMapList } from './useDailyMapList'

interface TodayTabProps extends DailyMapTabProps {
    daily: DailyMapTodayResult
    userProfile: UserProfile | undefined
    onReviewed: () => void
}

export function TodayTab({ daily, userProfile, onReviewed, ...props }: TodayTabProps) {
    const { today } = daily

    if (!today) {
        if (daily.failed) return <RushLoadError onRetry={daily.reload}>The Map of the Day could not be loaded.</RushLoadError>
        return <RushTabLoading label="Loading the Map of the Day" />
    }

    const view = todayView(today)
    const next = <NextStart startsAt={today.next_starts_at} clockOffsetMs={daily.clockOffsetMs} />

    return (
        <>
            {daily.failed && <RushRefreshError>The Map of the Day could not be refreshed.</RushRefreshError>}
            {view.kind === 'first' || view.kind === 'gap' ? (
                <section aria-label="The next map" className="rounded-2xl border border-hairline/10 bg-card/40 px-4 py-16 text-center space-y-2">
                    <h2 className="text-lg font-semibold text-foreground">
                        {view.kind === 'first' ? 'The first Map of the Day is on its way' : 'There is no Map of the Day right now'}
                    </h2>
                    <p className="text-muted-foreground">{view.kind === 'first' ? 'It starts in' : 'The next one starts in'} {next}</p>
                </section>
            ) : (
                <>
                    <DayCard day={view.day} onMapSelect={props.onMapSelect}>
                        {view.kind === 'cancelled' ? (
                            <p role="status" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                                This Map of the Day was cancelled. Times set before that still count. The next map comes in {next}
                            </p>
                        ) : (
                            <p className="text-sm text-muted-foreground">Next map in {next}</p>
                        )}
                        <div className="space-y-1">
                            <DailyMapGoalProgress goal={view.day.goal} />
                            {view.points && <p className="text-sm text-muted-foreground">{view.points}</p>}
                        </div>
                        {view.me && <DailyMapOwnStatus me={view.me} day={view.day} />}
                        <DayActions day={view.day} live={view.kind === 'live'} me={view.me} accessToken={props.accessToken} userProfile={userProfile} onReviewed={onReviewed} />
                    </DayCard>
                    <HowItWorks day={view.day} />
                    <TodayLeaderboard key={view.day.day} day={view.day} {...props} />
                </>
            )}
            {(view.kind === 'first' || view.kind === 'gap') && <HowItWorks day={null} />}
        </>
    )
}

function NextStart({ startsAt, clockOffsetMs }: { startsAt: string; clockOffsetMs: number }) {
    const timezone = useDisplayTimezone()
    const moment = formatZoned(Date.parse(startsAt), timezone, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    return (
        <>
            <DailyMapCountdown until={startsAt} clockOffsetMs={clockOffsetMs} className="text-lg font-bold text-foreground" />
            {' '}<span className="whitespace-nowrap">({moment})</span>
        </>
    )
}

interface DayActionsProps {
    day: DailyMapDay
    live: boolean
    me: DailyMapViewer | null
    accessToken: string
    userProfile: UserProfile | undefined
    onReviewed: () => void
}

function DayActions({ day, live, me, accessToken, userProfile, onReviewed }: DayActionsProps) {
    return (
        <div className="flex flex-col gap-3 empty:hidden">
            {live && <PlayButton day={day} userProfile={userProfile} />}
            {me && <RatingPrompt day={day} me={me} accessToken={accessToken} onReviewed={onReviewed} />}
        </div>
    )
}

function TodayLeaderboard({ day, ...props }: DailyMapTabProps & { day: DailyMapDay }) {
    const list = useDailyMapList(props, 'day')
    const fetchRanking = useMemo(() => fetchDayRanking(day.day), [day.day])
    return (
        <RankingPanel
            listId={day.day}
            list={list}
            fetchRanking={fetchRanking}
            layout={DAY_LAYOUT}
            heading={<h2 className="text-lg font-semibold text-foreground">Leaderboard</h2>}
            emptyMessage={day.state === 'live' ? 'Nobody has done it yet. Be the first!' : 'Nobody did it before the cancel.'}
        />
    )
}
