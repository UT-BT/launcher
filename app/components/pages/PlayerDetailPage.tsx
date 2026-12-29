import { lazy, Suspense, useEffect, useState } from 'react'
import { LazyModalGate } from '@/app/components/shared/LazyModalGate'
import { useNavState } from '@/app/components/navigation/useNavState'
import { useNavScrollRestore } from '@/app/components/navigation/useNavScrollRestore'
import { useDocumentTitle } from '@/app/components/navigation/useDocumentMeta'
import { SITE_NAME } from '@/app/components/navigation/titles'
import {
    fetchUserSummary,
    fetchUserActivity,
    fetchMapsCount,
    type UserSummary,
    type UserProfile,
    type UserActivityBucket,
} from '@/app/utils/api'
import { useRefreshCooldown } from '@/app/hooks/useRefreshCooldown'
import { useRegisterPageRefresh } from '@/app/components/navigation/PageRefreshContext'
import { useAsync } from '@/app/hooks/useAsync'
import { HeroSection } from './playerDetail/HeroSection'
import { DailyMapCard } from './playerDetail/DailyMapCard'
import { authoredDaysText } from './playerDetail/dailyMapStats'
import { useDailyMapUser } from './playerDetail/useDailyMapUser'
import { MedalShowcaseCard } from './playerDetail/MedalShowcaseCard'
import { RecentCapsCard } from './playerDetail/RecentCapsCard'
import { DisallowedCapsCard } from './playerDetail/DisallowedCapsCard'
import { PersonalBestsCard } from './playerDetail/PersonalBestsCard'
import { WorldRecordsCard } from './playerDetail/WorldRecordsCard'
import { PlaytimeBreakdownCard } from './playerDetail/PlaytimeBreakdownCard'
import { ReviewsAuthoredCard } from './playerDetail/ReviewsAuthoredCard'
import { FavoriteMapsCard } from './playerDetail/FavoriteMapsCard'
import { UncappedMapsCard } from './playerDetail/UncappedMapsCard'
import { PlayerAchievementsCard } from './playerDetail/PlayerAchievementsCard'
import { AuthoredMapsCard } from './playerDetail/AuthoredMapsCard'
import { RushTab } from './playerDetail/RushTab'
import { useHasRushResults } from './playerDetail/rushVisibility'
import { MainSectionTabs, type PlayerDetailTab } from './playerDetail/MainSectionTabs'
import { DEFAULT_PLAYER_DETAIL_TAB, playerDetailTabs } from './playerDetail/playerDetailTabs'

const ProfileFriendActions = lazy(() => import('@/app/components/friends/ProfileFriendActions').then(m => ({ default: m.ProfileFriendActions })))
const ChangeTitleModal = lazy(() => import('@/app/components/modals/ChangeTitleModal').then(m => ({ default: m.ChangeTitleModal })))
const PlayerActivityChart = lazy(() => import('./playerDetail/PlayerActivityChart'))

interface PlayerDetailPageProps {
    userId: string | number
    userProfile?: UserProfile
    favoriteMapNames: Set<string>
    onToggleFavorite: (mapName: string) => void
    onMapSelect?: (mapName: string) => void
}

export function PlayerDetailPage({
    userId, userProfile, favoriteMapNames, onToggleFavorite, onMapSelect,
}: PlayerDetailPageProps) {
    const accessToken = userProfile?.accessToken ?? ''
    const currentUserId = userProfile?.id ?? undefined
    const isSelf = currentUserId != null && String(currentUserId) === String(userId)

    const [refreshKey, setRefreshKey] = useState(0)
    const refreshCooldown = useRefreshCooldown()

    const [storedTab, setActiveTab] = useNavState<PlayerDetailTab>('player.activeTab', DEFAULT_PLAYER_DETAIL_TAB)
    const [changeTitleOpen, setChangeTitleOpen] = useState(false)

    const [activity, setActivity] = useState<UserActivityBucket[]>([])
    const [chartLoading, setChartLoading] = useState(true)
    const [authoredMapCount, setAuthoredMapCount] = useState<number | null>(null)

    const { data: summaryData, loading, error } = useAsync<UserSummary>(
        () => fetchUserSummary(accessToken, userId),
        [accessToken, userId, refreshKey],
        { enabled: true, errorMessage: 'Failed to load player data.' },
    )
    const summary = summaryData ?? null

    useDocumentTitle(summary?.profile?.alias, SITE_NAME)

    useRegisterPageRefresh({
        onRefresh: () => refreshCooldown.trigger(() => setRefreshKey(k => k + 1)),
        refreshing: loading,
        disabled: !refreshCooldown.canRefresh,
        tooltip: refreshCooldown.canRefresh ? 'Refresh' : `Wait ${refreshCooldown.remainingSeconds}s`,
    })

    useNavScrollRestore(!loading)

    // Lazy-load aggregated lifetime activity once initial summary is in.
    useEffect(() => {
        let cancelled = false
        if (!summary) return
        setChartLoading(true)
        fetchUserActivity(accessToken, userId)
            .then(rows => { if (!cancelled) setActivity(rows) })
            .catch(err => console.error('Failed to load activity chart data:', err))
            .finally(() => { if (!cancelled) setChartLoading(false) })
        return () => { cancelled = true }
    }, [accessToken, userId, summary, refreshKey])

    useEffect(() => {
        setAuthoredMapCount(null)
    }, [userId])

    useEffect(() => {
        let cancelled = false
        if (!summary) return
        fetchMapsCount(accessToken, { authorRef: String(userId) })
            .then(n => { if (!cancelled) setAuthoredMapCount(n) })
            .catch(() => { if (!cancelled) setAuthoredMapCount(0) })
        return () => { cancelled = true }
    }, [accessToken, userId, summary, refreshKey])

    const dailyMap = useDailyMapUser(accessToken, userId, refreshKey)
    const hasRushResults = useHasRushResults(accessToken, userId, summary, refreshKey)

    const counts = summary?.counts ?? null
    const medals = summary?.medals ?? null
    const { tabs, activeTab } = playerDetailTabs(storedTab, counts, authoredMapCount, hasRushResults)

    return (
        <div className="space-y-4 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-0 duration-500">

            <HeroSection
                userId={userId}
                summary={summary}
                loading={loading}
                isSelf={isSelf}
                onChangeTitle={isSelf ? () => setChangeTitleOpen(true) : undefined}
                onOpenRush={hasRushResults ? () => setActiveTab('rush') : undefined}
                actions={accessToken && currentUserId != null && !isSelf ? (
                    <Suspense fallback={null}>
                        <ProfileFriendActions accessToken={accessToken} playerId={String(userId)} />
                    </Suspense>
                ) : undefined}
                chart={
                    <Suspense fallback={<div className="h-full min-h-[140px] bg-hairline/[0.02] border border-hairline/5 rounded-lg animate-pulse" />}>
                        <PlayerActivityChart activity={activity} loading={chartLoading} />
                    </Suspense>
                }
            />

            {error && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm shrink-0">
                    {error}
                </div>
            )}

            <div className="overflow-x-auto pr-1 space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-4 space-y-4">
                        <MedalShowcaseCard medals={medals} loading={loading} />
                        <DailyMapCard user={dailyMap} />
                        <ReviewsAuthoredCard
                            accessToken={accessToken}
                            userId={userId}
                            isSelf={isSelf}
                            totalCount={counts?.map_review_count}
                            onMapSelect={onMapSelect}
                        />
                        <FavoriteMapsCard
                            accessToken={accessToken}
                            userId={userId}
                            isSelf={isSelf}
                            favoriteMapNames={favoriteMapNames}
                            onToggleFavorite={isSelf ? onToggleFavorite : undefined}
                            onMapSelect={onMapSelect}
                            totalCount={counts?.favorite_count}
                        />
                    </div>

                    <div className="lg:col-span-8">
                        {activeTab === 'caps' && (
                            <RecentCapsCard
                                accessToken={accessToken}
                                userId={userId}
                                favoriteMapNames={favoriteMapNames}
                                onToggleFavorite={isSelf ? onToggleFavorite : undefined}
                                canEditFavorites={isSelf}
                                onMapSelect={onMapSelect}
                                tabsSlot={<MainSectionTabs tabs={tabs} active={activeTab} onChange={setActiveTab} />}
                            />
                        )}

                        {activeTab === 'rush' && (
                            <RushTab
                                standing={summary?.rush ?? null}
                                accessToken={accessToken}
                                userId={userId}
                                onMapSelect={onMapSelect}
                                tabsSlot={<MainSectionTabs tabs={tabs} active={activeTab} onChange={setActiveTab} />}
                            />
                        )}

                        {activeTab === 'disallowed' && (
                            <DisallowedCapsCard
                                accessToken={accessToken}
                                userId={userId}
                                onMapSelect={onMapSelect}
                                tabsSlot={<MainSectionTabs tabs={tabs} active={activeTab} onChange={setActiveTab} />}
                            />
                        )}

                        {activeTab === 'pbs' && (
                            <PersonalBestsCard
                                accessToken={accessToken}
                                userId={userId}
                                favoriteMapNames={favoriteMapNames}
                                onToggleFavorite={isSelf ? onToggleFavorite : undefined}
                                canEditFavorites={isSelf}
                                onMapSelect={onMapSelect}
                                tabsSlot={<MainSectionTabs tabs={tabs} active={activeTab} onChange={setActiveTab} />}
                            />
                        )}

                        {activeTab === 'wrs' && (
                            <WorldRecordsCard
                                accessToken={accessToken}
                                userId={userId}
                                totalCount={counts?.wr_count ?? 0}
                                onMapSelect={onMapSelect}
                                tabsSlot={<MainSectionTabs tabs={tabs} active={activeTab} onChange={setActiveTab} />}
                            />
                        )}

                        {activeTab === 'playtime' && (
                            <PlaytimeBreakdownCard
                                accessToken={accessToken}
                                userId={userId}
                                onMapSelect={onMapSelect}
                                tabsSlot={<MainSectionTabs tabs={tabs} active={activeTab} onChange={setActiveTab} />}
                            />
                        )}

                        {activeTab === 'uncapped' && (
                            <UncappedMapsCard
                                accessToken={accessToken}
                                userId={userId}
                                onMapSelect={onMapSelect}
                                tabsSlot={<MainSectionTabs tabs={tabs} active={activeTab} onChange={setActiveTab} />}
                            />
                        )}

                        {activeTab === 'achievements' && (
                            <PlayerAchievementsCard
                                accessToken={accessToken}
                                userId={userId}
                                tabsSlot={<MainSectionTabs tabs={tabs} active={activeTab} onChange={setActiveTab} />}
                            />
                        )}

                        {activeTab === 'maps' && (
                            <AuthoredMapsCard
                                accessToken={accessToken}
                                userId={userId}
                                isSelf={isSelf}
                                dailyMapNote={dailyMap && authoredDaysText(dailyMap)}
                                onMapSelect={onMapSelect}
                                tabsSlot={<MainSectionTabs tabs={tabs} active={activeTab} onChange={setActiveTab} />}
                            />
                        )}
                    </div>
                </div>
            </div>

            <LazyModalGate open={changeTitleOpen}>
                <ChangeTitleModal
                    isOpen={changeTitleOpen}
                    onClose={() => setChangeTitleOpen(false)}
                    accessToken={accessToken}
                    userId={currentUserId != null ? String(currentUserId) : undefined}
                    currentTitleId={userProfile?.active_title?.id ?? undefined}
                    onTitleChanged={() => {
                        window.dispatchEvent(new CustomEvent('refresh-user-profile'))
                        setRefreshKey(k => k + 1)
                    }}
                />
            </LazyModalGate>
        </div>
    )
}
