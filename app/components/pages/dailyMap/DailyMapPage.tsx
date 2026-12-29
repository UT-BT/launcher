import { useCallback, useState } from 'react'
import { cn } from '@/lib/utils'
import type { UserProfile } from '@/app/utils/api'
import { runningDay } from '@/app/components/dailyMap/dailyMapClock'
import { useDailyMapToday, type DailyMapTodayCache } from '@/app/components/dailyMap/useDailyMapToday'
import { useRegisterPageRefresh } from '@/app/components/navigation/PageRefreshContext'
import { useRefreshCooldown } from '@/app/hooks/useRefreshCooldown'
import type { DailyMapPageProps, DailyMapTabProps } from './DailyMapPage.types'
import { LeaderboardsTab } from './LeaderboardsTab'
import { PastDayView } from './PastDayView'
import { PastTab } from './PastTab'
import { PlaceLink } from './PlaceLink'
import { boardFor, DAILY_MAP_TABS, tabFor, tabParams, type DailyMapTab } from './tabs'
import { TodayTab } from './TodayTab'

interface Props extends DailyMapPageProps {
    tab?: string
    board?: string
    month?: string
    day?: string
    userProfile?: UserProfile
}

export function DailyMapPage({ tab, board, month, day, userProfile, ...page }: Props) {
    const active = tabFor(tab)
    const accessToken = userProfile?.accessToken ?? ''
    const viewerId = userProfile?.id != null ? String(userProfile.id) : null
    const { caches, onCachesChange } = page

    const cooldown = useRefreshCooldown()
    const [refreshCount, setRefreshCount] = useState(0)
    const [listLoading, setListLoading] = useState(false)

    const onTodayChange = useCallback((today: DailyMapTodayCache) => onCachesChange(prev => ({ ...prev, today })), [onCachesChange])
    const daily = useDailyMapToday({ accessToken, viewerId, cache: caches.today ?? null, onCacheChange: onTodayChange, refreshCount })

    const markReviewed = useCallback(() => onCachesChange(prev => {
        const me = prev.today?.today.me
        return prev.today && me ? { ...prev, today: { ...prev.today, today: { ...prev.today.today, me: { ...me, reviewed: true } } } } : prev
    }), [onCachesChange])

    useRegisterPageRefresh({
        onRefresh: () => { cooldown.trigger(() => setRefreshCount(count => count + 1)) },
        refreshing: daily.loading || listLoading,
        disabled: !cooldown.canRefresh,
        tooltip: cooldown.canRefresh ? 'Refresh Data' : `Wait ${cooldown.remainingSeconds}s`,
    })

    const tabProps: DailyMapTabProps = { ...page, accessToken, viewerId, refreshCount: refreshCount + daily.newDays, onListLoading: setListLoading }

    return (
        <div className="space-y-4 flex flex-col overflow-hidden">
            <h1 className="text-2xl font-bold text-foreground leading-tight shrink-0">Map of the Day</h1>
            <TabBar active={active} />
            {active === 'today' && <TodayTab {...tabProps} daily={daily} userProfile={userProfile} onReviewed={markReviewed} />}
            {active === 'leaderboards' && (
                <LeaderboardsTab {...tabProps} board={boardFor(board)} month={month} runningMonth={runningDay(daily.today)?.slice(0, 7) ?? null} />
            )}
            {active === 'past' && (day === undefined ? <PastTab {...tabProps} /> : <PastDayView {...tabProps} day={day} />)}
        </div>
    )
}

function TabBar({ active }: { active: DailyMapTab }) {
    return (
        <nav aria-label="Map of the Day tabs" className="flex items-center sm:gap-1 border-b border-hairline/10 overflow-x-auto overflow-y-hidden shrink-0">
            {DAILY_MAP_TABS.map(({ id, label }) => (
                <PlaceLink
                    key={id}
                    params={tabParams(id)}
                    current={active === id}
                    className={cn(
                        'inline-flex items-center justify-center max-sm:flex-auto px-1 sm:px-3 py-2 touch:min-h-11 text-sm font-medium whitespace-nowrap border-b transition-colors cursor-pointer',
                        active === id
                            ? 'border-accent-400 text-foreground'
                            : 'border-transparent text-muted-foreground hover:text-foreground',
                    )}
                >
                    {label}
                </PlaceLink>
            ))}
        </nav>
    )
}
