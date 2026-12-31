import { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react'
import { LazyModalGate } from '@/app/components/shared/LazyModalGate'
import { cn } from '@/lib/utils'
import { Activity, AlertTriangle, RefreshCw } from 'lucide-react'
import {
    UserProfile, fetchSummary, fetchHotMaps, fetchNews, fetchNewsCategories,
    fetchUserSummary,
    Summary, SummaryWorldRecord, HotMap, NewsArticle, NewsCategoryDef,
    UserSummary, MedalHuntOpportunity, PendingReviewsPage,
} from '@/app/utils/api'
import type { AchievementsPageCaches } from '@/app/components/pages/AchievementsPage.types'
import { Button } from '@/app/components/ui/button'
import { Modal } from '@/app/components/ui/modal'
import { useReplayWatch } from '@/app/hooks/useReplayWatch'
import { useRefreshCooldown } from '@/app/hooks/useRefreshCooldown'
import { useServerJoin } from '@/app/hooks/useServerJoin'
import { useRegisterPageRefresh } from '@/app/components/navigation/PageRefreshContext'
import type { Server } from '@/app/utils/server-utils'

import { SpotlightSection, type SectionAccent } from './home/SpotlightSection'
import { CommunityStatsRow } from './home/CommunityStatsRow'
import { LatestRecordsCard } from './home/LatestRecordsCard'
import { HottestPosterGrid } from './home/HottestPosterGrid'
import { YouDoorway } from './home/YouDoorway'
import { NewestMapsCard } from './home/NewestMapsCard'
import { RecentCapsCard } from './home/RecentCapsCard'
import { MapsToReviewCard } from './home/MapsToReviewCard'
import { NewsCard } from './home/news/NewsCard'
import { ProgressPlaceholder } from './home/ProgressPlaceholder'
import { AchievementProgressPreview } from './home/AchievementProgressPreview'
import { FavoriteServersCard } from './home/FavoriteServersCard'
import { MedalHuntCard } from './home/MedalHuntCard'
import type { RushTitles } from './home/rushTitles'
import type { DailyMapTodayCache } from '@/app/components/dailyMap/useDailyMapToday'
import { useRecapStatus } from '@/app/components/recap/RecapStatusProvider'
import { capabilities, fetchGatewayServers } from '@/app/platform'
import { requestLogin } from '@/app/components/shared/AuthRequiredModal'

const ReviewModal = lazy(() => import('@/app/components/modals/ReviewModal').then(m => ({ default: m.ReviewModal })))
const HistoryModal = lazy(() => import('@/app/components/modals/HistoryModal').then(m => ({ default: m.HistoryModal })))
const ReplayVideoModal = lazy(() => import('@/app/components/shared/ReplayVideoModal').then(m => ({ default: m.ReplayVideoModal })))
const RecapBanner = lazy(() => import('@/app/components/recap/recapEntryPoints').then(m => ({ default: m.RecapBanner })))
const SeasonalThemeNotice = lazy(() => import('./home/SeasonalThemeNotice').then(
    m => ({ default: m.SeasonalThemeNotice }),
    () => ({ default: () => null }),
))
const ClosingSoonBanner = lazy(() => import('./home/ClosingSoonBanner').then(
    m => ({ default: m.ClosingSoonBanner }),
    () => ({ default: () => null }),
))
const importPersonalProgress = () => import('./home/PersonalProgressSnapshot')
const PersonalProgressSnapshot = lazy(() => importPersonalProgress().then(
    m => ({ default: m.PersonalProgressSnapshot }),
    () => ({ default: () => <></> }),
))
const RushTitlesCard = lazy(() => import('./home/RushTitlesCard').then(
    m => ({ default: m.RushTitlesCard }),
    () => ({ default: () => null }),
))
const DailyMapCard = lazy(() => import('./home/DailyMapCard').then(
    m => ({ default: m.DailyMapCard }),
    () => ({ default: NoDailyMap }),
))

const DAILY_MAP_SPACE = {
    signedInUnanswered: capabilities.game
        ? 'min-h-[34.25rem]'
        : 'min-h-[53.25rem] touch:min-h-[58.5rem] sm:min-h-[45rem] sm:touch:min-h-[50.25rem] xl:min-h-[33.5rem] xl:touch:min-h-[36.25rem]',
    signedIn: 'min-h-[44rem] touch:min-h-[48.25rem] sm:min-h-[40.25rem] sm:touch:min-h-[44.5rem] xl:min-h-[29.25rem] xl:touch:min-h-[30.25rem]',
    signedOut: 'min-h-[35rem] touch:min-h-[38.25rem] sm:min-h-[33.5rem] sm:touch:min-h-[37rem] xl:min-h-[22rem] xl:touch:min-h-[23rem]',
}

const ACCENTS: Record<string, SectionAccent> = {
    dailyMap: { tick: 'bg-accent-400' },
    worldRecords: { tick: 'bg-blue-400' },
    hotMaps: { tick: 'bg-accent-400' },
    newMaps: { tick: 'bg-accent-400' },
    news: { tick: 'bg-accent-400' },
    reviews: { tick: 'bg-orange-300' },
    caps: { tick: 'bg-amber-400' },
    personal: { tick: 'bg-amber-400' },
    medalHunt: { tick: 'bg-red-500 shadow-[0_0_10px_rgba(248,113,113,0.65)]' },
    achievements: { tick: 'bg-emerald-400' },
    favoriteServers: { tick: 'bg-violet-400' },
    rushTitles: { tick: 'bg-amber-400' },
}

export interface HomePageCaches {
    summary: Summary | null
    hotMaps: HotMap[]
    news: NewsArticle[]
    newsCategories: NewsCategoryDef[]
    userSummary: UserSummary | null
    servers: Server[] | null
    medalHunt: MedalHuntOpportunity[] | null
    mapsCount: number | null
    playersCount: number | null
    pendingReviews: PendingReviewsPage | null
    rushTitles: RushTitles | null
    dailyMap: DailyMapTodayCache | null | undefined
    lastRefreshIso: string | null
}

export const DEFAULT_HOME_CACHES: HomePageCaches = {
    summary: null,
    hotMaps: [],
    news: [],
    newsCategories: [],
    userSummary: null,
    servers: null,
    medalHunt: null,
    mapsCount: null,
    playersCount: null,
    pendingReviews: null,
    rushTitles: null,
    dailyMap: undefined,
    lastRefreshIso: null,
}

interface HomeProps {
    userProfile?: UserProfile
    installationStatus?: 'valid' | 'no-install' | 'unsupported' | null
    newsSeenIso?: string | null
    favoriteMapNames: Set<string>
    favoriteServerIds: Set<string>
    favoriteServersLoadFailed: boolean
    caches: HomePageCaches
    onCachesChange: (updater: (prev: HomePageCaches) => HomePageCaches) => void
    achievementsCaches: AchievementsPageCaches
    onEnsureAchievements: (force?: boolean) => void
    onToggleFavorite: (mapName: string) => void
    onToggleServerFavorite: (serverId: string) => void
    onMapSelect?: (mapName: string) => void
    onViewServers?: () => void
    onViewMaps?: () => void
    onViewNewMaps?: () => void
    onViewWorldRecords?: () => void
    onViewPlayers?: () => void
    onViewNews?: () => void
}

const EMPTY_SUMMARY: Summary = {
    global: { newMaps: 0, newRecords: 0 },
    achievements: [],
    recentWorldRecords: [],
    newMaps: [],
}

function NoDailyMap({ onCacheChange }: { onCacheChange: (cache: null) => void }) {
    useEffect(() => onCacheChange(null), [onCacheChange])
    return null
}

function SignInStrip() {
    return (
        <div className="rounded-2xl border border-accent-500/25 bg-gradient-to-br from-accent-500/10 to-card/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
                <div className="font-semibold text-foreground">Make UTBT yours</div>
                <p className="mt-1 text-sm text-muted-foreground">Sign in to track medals and achievements, review maps, and sync favorites.</p>
            </div>
            <Button onClick={() => requestLogin({ feature: 'personalize UTBT' })}>Continue with Discord</Button>
        </div>
    )
}

export function Home({
    userProfile, installationStatus, newsSeenIso, favoriteMapNames, favoriteServerIds,
    favoriteServersLoadFailed,
    caches, onCachesChange, achievementsCaches, onEnsureAchievements,
    onToggleFavorite, onToggleServerFavorite, onMapSelect,
    onViewServers, onViewMaps, onViewNewMaps, onViewWorldRecords, onViewPlayers, onViewNews,
}: HomeProps) {
    const recapFeatured = !!useRecapStatus().status?.featured
    const refreshCooldown = useRefreshCooldown()
    const { summary, hotMaps, news, newsCategories, userSummary, servers } = caches
    const hasCachedData = summary !== null
    const [firstVisit] = useState(!hasCachedData)
    const [returnedUnanswered] = useState(hasCachedData && caches.dailyMap === undefined)
    const [loading, setLoading] = useState(!hasCachedData)
    const [error, setError] = useState<string | null>(null)
    const [reviewOpen, setReviewOpen] = useState(false)
    const [historyOpen, setHistoryOpen] = useState(false)
    const { join: handleJoinServer, notice: launchNotice, clearNotice: clearLaunchNotice } = useServerJoin()
    const [activeReviewMap, setActiveReviewMap] = useState<string | null>(null)
    const [reviewsRefreshKey, setReviewsRefreshKey] = useState(0)
    const [refreshKey, setRefreshKey] = useState(0)
    const mountedRef = useRef(true)

    const replay = useReplayWatch()

    const loadData = useCallback(async (isActive: () => boolean = () => true) => {
        if (!userProfile?.accessToken && !capabilities.anonymousBrowse) return
        const token = userProfile?.accessToken ?? ''
        setLoading(true)
        setError(null)
        try {
            const [summaryData, hotMapsData, newsData, newsCategoryData, serverData, userSummaryData] = await Promise.all([
                fetchSummary(token),
                fetchHotMaps(token).catch(() => [] as HotMap[]),
                fetchNews(token).catch(() => [] as NewsArticle[]),
                fetchNewsCategories(token).catch(() => [] as NewsCategoryDef[]),
                fetchGatewayServers().catch(() => [] as Server[]),
                userProfile?.id
                    ? fetchUserSummary(token, userProfile.id).catch(() => null as UserSummary | null)
                    : Promise.resolve(null),
            ])
            if (!isActive()) return
            onCachesChange(prev => ({
                ...prev,
                summary: summaryData,
                hotMaps: hotMapsData,
                news: newsData,
                newsCategories: newsCategoryData,
                servers: serverData,
                userSummary: userSummaryData,
                lastRefreshIso: new Date().toISOString(),
            }))
        } catch (err) {
            if (!isActive()) return
            console.error('Failed to load summary:', err)
            setError('Failed to load the community feed.')
        } finally {
            if (isActive()) setLoading(false)
        }
    }, [userProfile?.accessToken, userProfile?.id, onCachesChange])

    useEffect(() => {
        if (!userProfile?.accessToken && !capabilities.anonymousBrowse) {
            setLoading(false)
            return
        }
        if (hasCachedData) setLoading(false)
        let cancelled = false
        loadData(() => !cancelled)
        return () => { cancelled = true }
        // Cached data renders immediately; the fetch still runs so a revisit
        // always shows live data (stale-while-revalidate).
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userProfile?.accessToken, loadData])

    useEffect(() => {
        if (!userProfile?.accessToken) return
        onEnsureAchievements()
        importPersonalProgress().catch(() => undefined)
    }, [userProfile?.accessToken, onEnsureAchievements])

    useEffect(() => () => { mountedRef.current = false }, [])

    const handleMedalHuntLoaded = useCallback((rows: MedalHuntOpportunity[]) => {
        onCachesChange(prev => ({ ...prev, medalHunt: rows }))
    }, [onCachesChange])

    const handleCountsLoaded = useCallback((counts: { mapsCount: number | null; playersCount: number | null }) => {
        onCachesChange(prev => ({ ...prev, mapsCount: counts.mapsCount, playersCount: counts.playersCount }))
    }, [onCachesChange])

    const handlePendingReviewsLoaded = useCallback((page: PendingReviewsPage) => {
        onCachesChange(prev => ({ ...prev, pendingReviews: page }))
    }, [onCachesChange])

    const handleRushTitlesLoaded = useCallback((titles: RushTitles) => {
        onCachesChange(prev => ({ ...prev, rushTitles: titles }))
    }, [onCachesChange])

    const handleDailyMapChange = useCallback((dailyMap: DailyMapTodayCache | null) => {
        onCachesChange(prev => ({ ...prev, dailyMap }))
    }, [onCachesChange])

    const handleReviewed = () => {
        loadData()
        setReviewsRefreshKey(k => k + 1)
    }

    useRegisterPageRefresh({
        onRefresh: () => refreshCooldown.trigger(() => {
            onCachesChange(prev => ({
                ...prev,
                medalHunt: null,
                mapsCount: null,
                playersCount: null,
                pendingReviews: null,
            }))
            loadData(() => mountedRef.current)
            onEnsureAchievements(true)
            setReviewsRefreshKey(k => k + 1)
            setRefreshKey(k => k + 1)
        }),
        refreshing: loading,
        disabled: !refreshCooldown.canRefresh,
        tooltip: refreshCooldown.canRefresh ? 'Refresh' : `Wait ${refreshCooldown.remainingSeconds}s`,
    })

    const handleReviewMap = (mapName: string) => {
        setActiveReviewMap(mapName)
        setReviewOpen(true)
    }

    const handleWatchReplay = (record: SummaryWorldRecord) => {
        replay.openReplay({
            capId: record.id,
            mapName: record.mapName,
            time: record.time,
            alias: record.alias ?? undefined,
        })
    }

    const handleWatchAchievement = (cap: Summary['achievements'][number]) => {
        replay.openReplay({
            capId: cap.id,
            teamCapId: cap.isTeam ? cap.teamCapId ?? undefined : undefined,
            mapName: cap.mapName,
            time: cap.time,
            alias: userProfile?.alias ?? undefined,
        })
    }

    const newsFeed = useMemo(() => news.slice(0, 5), [news])
    const newsCategoryMap = useMemo(() => new Map(newsCategories.map(c => [c.key, c])), [newsCategories])
    const achievementDefinitionMap = useMemo(
        () => new Map(achievementsCaches.definitions.map(d => [d.code, d])),
        [achievementsCaches.definitions],
    )

    if (!userProfile && !capabilities.anonymousBrowse) {
        return (
            <div className="flex h-full items-center justify-center">
                <div className="text-center space-y-4">
                    <Activity className="size-12 text-muted-foreground/20 mx-auto" />
                    <p className="text-muted-foreground font-medium">Please log in to view the community feed.</p>
                </div>
            </div>
        )
    }

    if (error && !summary) {
        return (
            <div className="flex h-full items-center justify-center">
                <div className="text-center space-y-4">
                    <AlertTriangle className="size-12 text-red-500/50 mx-auto" />
                    <p className="text-red-400 font-medium">{error}</p>
                    <Button onClick={() => loadData()} variant="outline" className="gap-2">
                        <RefreshCw className="size-4" /> Try Again
                    </Button>
                </div>
            </div>
        )
    }

    const signedInSpace = returnedUnanswered ? DAILY_MAP_SPACE.signedInUnanswered : DAILY_MAP_SPACE.signedIn
    const dailyMapSpace = userProfile ? signedInSpace : DAILY_MAP_SPACE.signedOut
    const dailyMapPlaceholder = <div className={cn(dailyMapSpace, 'animate-pulse rounded-2xl bg-hairline/5')} />
    const dailyMapCard = (
        <Suspense fallback={dailyMapPlaceholder}>
            <DailyMapCard
                accent={ACCENTS.dailyMap}
                userProfile={userProfile}
                cache={caches.dailyMap}
                onCacheChange={handleDailyMapChange}
                refreshCount={refreshKey + reviewsRefreshKey}
                onMapSelect={onMapSelect}
                onReviewed={handleReviewed}
                placeholder={dailyMapPlaceholder}
                className={dailyMapSpace}
            />
        </Suspense>
    )

    const top = (
        <>
            {!userProfile && <SignInStrip />}
            {dailyMapCard}
        </>
    )

    if ((loading && !summary) || (firstVisit && caches.dailyMap === undefined)) {
        return (
            <div className="space-y-6 pb-12 pt-2">
                {top}
                <div className="h-64 bg-hairline/5 rounded-2xl animate-pulse" />
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                        <div key={i} className="h-16 bg-hairline/5 rounded-xl animate-pulse" />
                    ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div className="lg:col-span-4 h-72 bg-hairline/5 rounded-xl animate-pulse" />
                    <div className="lg:col-span-8 h-72 bg-hairline/5 rounded-xl animate-pulse" />
                </div>
            </div>
        )
    }

    const data = summary ?? EMPTY_SUMMARY
    const recentWRs = data.recentWorldRecords ?? []
    const newMaps = data.newMaps ?? []
    const playersOnline = Array.isArray(servers) ? servers.reduce((sum, s) => sum + s.player_count, 0) : null

    const renderNewsSection = (span: string) => (
        <SpotlightSection
            key="news"
            title="Latest News"
            accent={ACCENTS.news}
            actionLabel={onViewNews ? 'See All' : undefined}
            onAction={onViewNews}
            actionView="news"
            className={span}
        >
            <NewsCard
                articles={newsFeed}
                categories={newsCategoryMap}
                newSince={newsSeenIso ?? null}
                className="grid grid-cols-1 md:grid-cols-1 gap-3 space-y-0 overflow-y-auto pr-1"
            />
        </SpotlightSection>
    )

    const renderFavoriteServersSection = (span: string) => (
        <SpotlightSection
            key="favorite-servers"
            title="Your Favorite Servers"
            accent={ACCENTS.favoriteServers}
            actionLabel="See All"
            onAction={onViewServers}
            actionView="servers"
            className={span}
        >
            <FavoriteServersCard
                favoriteServerIds={favoriteServerIds}
                loadFailed={favoriteServersLoadFailed}
                liveServers={servers ?? []}
                installationStatus={installationStatus}
                signedIn={Boolean(userProfile?.accessToken)}
                onJoin={handleJoinServer}
                onToggleFavorite={onToggleServerFavorite}
                onSignIn={() => requestLogin({ feature: 'save favorite servers', description: 'Sign in to save favorite servers to your profile and sync them across the launcher and the website.' })}
                onViewServers={onViewServers}
            />
        </SpotlightSection>
    )

    const renderHottestMapsSection = (span: string) => (
        <SpotlightSection
            key="hottest-maps"
            title="Hottest Maps"
            accent={ACCENTS.hotMaps}
            actionLabel={onViewMaps ? 'See All' : undefined}
            onAction={onViewMaps}
            actionView="maps"
            className={span}
        >
            <HottestPosterGrid
                maps={hotMaps}
                favoriteMapNames={favoriteMapNames}
                onToggleFavorite={onToggleFavorite}
                onMapSelect={onMapSelect}
            />
        </SpotlightSection>
    )

    const renderNewestMapsSection = (span: string) => (
        <SpotlightSection
            key="newest-maps"
            title="Newest Maps"
            accent={ACCENTS.newMaps}
            actionLabel={onViewMaps ? 'See All' : undefined}
            onAction={onViewMaps}
            actionView="maps"
            className={span}
        >
            <NewestMapsCard
                maps={newMaps}
                favoriteMapNames={favoriteMapNames}
                onToggleFavorite={onToggleFavorite}
                onMapSelect={onMapSelect}
            />
        </SpotlightSection>
    )

    const renderLatestRecordsSection = (span: string) => (
        <SpotlightSection
            key="latest-records"
            title="Latest World Records"
            accent={ACCENTS.worldRecords}
            actionLabel={onViewWorldRecords ? 'See All' : undefined}
            onAction={onViewWorldRecords}
            actionView="world-records"
            className={span}
        >
            <LatestRecordsCard
                records={recentWRs}
                currentUserId={userProfile?.id ?? undefined}
                favoriteMapNames={favoriteMapNames}
                onToggleFavorite={onToggleFavorite}
                onMapSelect={onMapSelect}
                onWatchReplay={handleWatchReplay}
                loadingCapId={replay.loadingCapId}
            />
        </SpotlightSection>
    )

    const anonymousSections = [
        ...(newsFeed.length > 0 ? [renderNewsSection] : []),
        renderFavoriteServersSection,
        renderHottestMapsSection,
        renderNewestMapsSection,
        renderLatestRecordsSection,
    ]

    return (
        <div className="space-y-6 pb-12 pt-2">
            {top}
            <Suspense fallback={null}>
                <SeasonalThemeNotice />
            </Suspense>
            {userProfile && (
                <Suspense fallback={null}>
                    <ClosingSoonBanner accessToken={userProfile.accessToken} />
                </Suspense>
            )}
            {recapFeatured && (
                <Suspense fallback={null}>
                    <RecapBanner />
                </Suspense>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {userProfile && (
                <YouDoorway
                    className="lg:col-span-6"
                    userId={userProfile.id ?? undefined}
                    alias={userProfile.alias}
                    title={userProfile.active_title ?? null}
                    worldRecords={userSummary?.medals?.world_records ?? null}
                />
                )}
                <CommunityStatsRow
                    className={userProfile ? "lg:col-span-6" : "lg:col-span-12"}
                    accessToken={userProfile?.accessToken}
                    playersOnline={playersOnline}
                    newMaps={data.global?.newMaps ?? 0}
                    totalMaps={caches.mapsCount}
                    totalPlayers={caches.playersCount}
                    onCountsLoaded={handleCountsLoaded}
                    onViewPlayers={onViewPlayers}
                    onViewServers={onViewServers}
                    onViewMaps={onViewMaps}
                    onViewNewMaps={onViewNewMaps}
                    refreshKey={refreshKey}
                />
            </div>

            <div className="space-y-4">
                {!userProfile ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                        {anonymousSections.map((render, i) => render(
                            i === anonymousSections.length - 1 && anonymousSections.length % 2 === 1
                                ? 'lg:col-span-12'
                                : 'lg:col-span-6',
                        ))}
                    </div>
                ) : (<>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {newsFeed.length > 0 && renderNewsSection('lg:col-span-6')}
                    {renderFavoriteServersSection(newsFeed.length > 0 ? 'lg:col-span-6' : 'lg:col-span-12')}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                    <SpotlightSection title="Your Progress" accent={ACCENTS.personal} className="lg:col-span-6">
                        <Suspense fallback={<ProgressPlaceholder />}>
                            <PersonalProgressSnapshot summary={userSummary} />
                        </Suspense>
                    </SpotlightSection>
                    <SpotlightSection title="Achievement Progress" accent={ACCENTS.achievements} className="lg:col-span-6">
                        <AchievementProgressPreview
                            achievements={achievementsCaches.progress}
                            definitions={achievementDefinitionMap}
                        />
                    </SpotlightSection>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    <SpotlightSection title="Medal Hunt" accent={ACCENTS.medalHunt} className="lg:col-span-6">
                        <MedalHuntCard
                            accessToken={userProfile.accessToken}
                            userId={userProfile.id}
                            refreshKey={refreshKey}
                            rows={caches.medalHunt}
                            onRowsLoaded={handleMedalHuntLoaded}
                            favoriteMapNames={favoriteMapNames}
                            onToggleFavorite={onToggleFavorite}
                            onMapSelect={onMapSelect}
                        />
                    </SpotlightSection>
                    {renderHottestMapsSection('lg:col-span-6')}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {renderNewestMapsSection('lg:col-span-6')}
                    <SpotlightSection title="Maps to Review" accent={ACCENTS.reviews} className="lg:col-span-6">
                        <MapsToReviewCard
                            accessToken={userProfile.accessToken}
                            refreshKey={reviewsRefreshKey}
                            firstPage={caches.pendingReviews}
                            onFirstPageLoaded={handlePendingReviewsLoaded}
                            favoriteMapNames={favoriteMapNames}
                            onToggleFavorite={onToggleFavorite}
                            onReview={handleReviewMap}
                            onMapSelect={onMapSelect}
                        />
                    </SpotlightSection>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                    {renderLatestRecordsSection('lg:col-span-6')}
                    <SpotlightSection
                        title="Your Latest Caps"
                        accent={ACCENTS.caps}
                        actionLabel="See More"
                        onAction={() => setHistoryOpen(true)}
                        className="lg:col-span-6"
                    >
                        <RecentCapsCard
                            caps={data.achievements}
                            playerUserId={userProfile?.id ?? undefined}
                            playerAlias={userProfile?.alias}
                            playerTitle={userProfile?.active_title ?? null}
                            favoriteMapNames={favoriteMapNames}
                            onToggleFavorite={onToggleFavorite}
                            onMapSelect={onMapSelect}
                            onWatchReplay={handleWatchAchievement}
                            loadingCapId={replay.loadingCapId}
                        />
                    </SpotlightSection>
                </div>
                </>)}
                <Suspense fallback={null}>
                    <RushTitlesCard
                        accent={ACCENTS.rushTitles}
                        accessToken={userProfile?.accessToken}
                        viewerId={userProfile?.id}
                        refreshKey={refreshKey}
                        titles={caches.rushTitles}
                        onTitlesLoaded={handleRushTitlesLoaded}
                    />
                </Suspense>
            </div>

            {userProfile && (<>
            <LazyModalGate open={historyOpen}>
                <HistoryModal
                    open={historyOpen}
                    onOpenChange={setHistoryOpen}
                    accessToken={userProfile.accessToken}
                    userAlias={userProfile.alias}
                    favoriteMapNames={favoriteMapNames}
                    onToggleFavorite={onToggleFavorite}
                    onReview={handleReviewMap}
                    onMapSelect={onMapSelect}
                />
            </LazyModalGate>

            <LazyModalGate open={reviewOpen}>
                <ReviewModal
                    open={reviewOpen}
                    onOpenChange={setReviewOpen}
                    accessToken={userProfile.accessToken}
                    userId={userProfile.id ?? undefined}
                    mapName={activeReviewMap}
                    onSuccess={handleReviewed}
                />
            </LazyModalGate>
            </>)}

            <LazyModalGate open={replay.video !== null}>
                <ReplayVideoModal state={replay.video} onClose={replay.clearVideo} />
            </LazyModalGate>

            <Modal
                isOpen={replay.error !== null}
                onClose={replay.clearError}
                title="Replay not available"
                className="w-[95%] sm:w-[440px] max-w-md"
            >
                <p className="text-sm text-muted-foreground">{replay.error}</p>
            </Modal>

            <Modal
                isOpen={launchNotice !== null}
                onClose={clearLaunchNotice}
                title={launchNotice?.title}
                className="w-[95%] sm:w-[440px] max-w-md"
            >
                <p className="text-sm text-muted-foreground">{launchNotice?.message}</p>
            </Modal>
        </div>
    )
}
