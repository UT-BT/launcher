import { useEffect } from 'react'
import { cn } from '@/lib/utils'
import type { UserProfile } from '@/app/utils/api'
import { fetchRushWinners } from '@/app/utils/rushApi'
import { useBroadcastFonts } from '@/app/components/broadcast/broadcastFonts'
import { useNavigation } from '@/app/components/navigation/NavigationContext'
import { NavLink } from '@/app/components/navigation/NavLink'
import { MonthTab } from './MonthTab'
import { OverallTab } from './OverallTab'
import type { RushTabProps } from './RushRatingPage.types'
import { RUSH_TABS, rushTabFor, rushTabParams, type RushTab } from './tabs'
import { useRushRefresh } from './useRushRefresh'
import { WinnersTab } from './WinnersTab'
import { YearTab } from './YearTab'

interface RushRatingPageProps extends Omit<RushTabProps, 'accessToken' | 'viewerId' | 'refresh'> {
    tab?: string
    period?: string
    userProfile?: UserProfile
}

export function RushRatingPage({ tab, period, userProfile, ...page }: RushRatingPageProps) {
    const active = rushTabFor(tab)
    const refresh = useRushRefresh()
    const accessToken = userProfile?.accessToken ?? ''
    const { onCachesChange } = page
    useBroadcastFonts()

    useEffect(() => {
        const controller = new AbortController()
        fetchRushWinners(accessToken, { limit: 1 }, controller.signal)
            .then(({ holders }) => {
                if (!controller.signal.aborted) onCachesChange(prev => ({ ...prev, holders }))
            })
            .catch(() => undefined)
        return () => controller.abort()
    }, [accessToken, onCachesChange, refresh.count])

    const tabProps: RushTabProps = {
        ...page,
        accessToken,
        viewerId: userProfile?.id != null ? String(userProfile.id) : null,
        refresh,
    }

    return (
        <div className="space-y-4 flex flex-col overflow-hidden">
            <h1 className="text-2xl font-bold text-foreground leading-tight shrink-0">Rush</h1>
            <RushTabBar active={active} />
            {active === 'overall' && <OverallTab {...tabProps} />}
            {active === 'month' && <MonthTab {...tabProps} period={period} />}
            {active === 'year' && <YearTab {...tabProps} period={period} />}
            {active === 'winners' && <WinnersTab {...tabProps} />}
        </div>
    )
}

function RushTabBar({ active }: { active: RushTab }) {
    const { navigate } = useNavigation()
    return (
        <nav aria-label="Rush tabs" className="flex items-center sm:gap-1 border-b border-hairline/10 overflow-x-auto overflow-y-hidden shrink-0">
            {RUSH_TABS.map(({ id, label }) => (
                <NavLink
                    key={id}
                    view="rush-rating"
                    params={rushTabParams(id)}
                    onActivate={() => navigate('rush-rating', rushTabParams(id))}
                    ariaCurrent={active === id ? 'page' : undefined}
                    className={cn(
                        'inline-flex items-center justify-center max-sm:flex-auto px-1 sm:px-3 py-2 touch:min-h-11 text-sm font-medium whitespace-nowrap border-b transition-colors cursor-pointer',
                        active === id
                            ? 'border-accent-400 text-foreground'
                            : 'border-transparent text-muted-foreground hover:text-foreground',
                    )}
                >
                    {label}
                </NavLink>
            ))}
        </nav>
    )
}
