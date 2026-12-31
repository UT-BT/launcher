import { useMemo } from 'react'
import type { UserProfile } from '@/app/utils/api'
import type { DailyMapDay } from '@/app/utils/dailyMapApi'
import { DailyMapGoalProgress } from '@/app/components/dailyMap/DailyMapGoalProgress'
import { DailyMapOwnStatus } from '@/app/components/dailyMap/DailyMapOwnStatus'
import { NextMapCard, NextMapLine } from '@/app/components/dailyMap/NextMap'
import { PlayButton } from '@/app/components/dailyMap/PlayButton'
import { RatingPrompt } from '@/app/components/dailyMap/RatingPrompt'
import type { DailyMapTodayResult } from '@/app/components/dailyMap/useDailyMapToday'
import { RushLoadError, RushRefreshError } from '@/app/components/pages/rushRating/RushListParts'
import { RushTabLoading } from '@/app/components/pages/rushRating/RushTabLoading'
import type { DailyMapTabProps } from './DailyMapPage.types'
import { DayCard } from './DayCard'
import { HowItWorks } from './HowItWorks'
import { dayLayout } from './rankingLayouts'
import { RankingPanel } from './RankingPanel'
import { fetchDayRanking } from './rankings'
import { todayView } from './todayView'
import { useDailyMapList } from './useDailyMapList'

const LAYOUT = dayLayout()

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
    const next = { startsAt: today.next_starts_at, clockOffsetMs: daily.clockOffsetMs }

    return (
        <>
            {daily.failed && <RushRefreshError>The Map of the Day could not be refreshed.</RushRefreshError>}
            {view.kind === 'first' || view.kind === 'gap' ? (
                <NextMapCard first={view.kind === 'first'} {...next} />
            ) : (
                <>
                    <DayCard
                        day={view.day}
                        onMapSelect={props.onMapSelect}
                        below={view.me && (
                            <>
                                <DailyMapOwnStatus me={view.me} day={view.day} />
                                <RatingPrompt day={view.day} me={view.me} accessToken={props.accessToken} onReviewed={onReviewed} />
                            </>
                        )}
                    >
                        <NextMapLine live={view.kind === 'live'} {...next} />
                        <div className="space-y-1">
                            <DailyMapGoalProgress goal={view.day.goal} />
                            {view.points && <p className="text-sm text-muted-foreground">{view.points}</p>}
                        </div>
                        {view.kind === 'live' && <PlayButton day={view.day} userProfile={userProfile} />}
                    </DayCard>
                    <HowItWorks day={view.day} startsAt={today.next_starts_at} />
                    <TodayLeaderboard key={view.day.day} day={view.day} {...props} />
                </>
            )}
            {(view.kind === 'first' || view.kind === 'gap') && <HowItWorks day={null} startsAt={today.next_starts_at} />}
        </>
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
            layout={LAYOUT}
            heading={<h2 className="text-lg font-semibold text-foreground">Leaderboard</h2>}
            emptyMessage={day.state === 'live' ? 'Nobody has capped it yet. Be the first!' : 'Nobody capped it before the cancel.'}
        />
    )
}
