import { fetchRushUser, type RushUser, type UserSummaryRush } from '@/app/utils/api'
import { useAsync } from '@/app/hooks/useAsync'
import { RushGraphCard } from './RushGraphCard'
import { RushMapsCard } from './RushMapsCard'
import { RushPeriodsCard } from './RushPeriodsCard'
import { RushTrophiesCard } from './RushTrophiesCard'

interface RushTabProps {
    accessToken: string
    userId: string | number
    standing: UserSummaryRush | null
    onMapSelect?: (mapName: string) => void
    tabsSlot?: React.ReactNode
}

export function RushTab({ accessToken, userId, standing, onMapSelect, tabsSlot }: RushTabProps) {
    const { data: results, loading, error } = useAsync<RushUser>(
        signal => fetchRushUser(accessToken, userId, signal),
        [accessToken, userId],
        { errorMessage: 'Failed to load the scores and trophies.' },
    )

    return (
        <div className="space-y-4">
            <RushGraphCard accessToken={accessToken} userId={userId} standing={standing} tabsSlot={tabsSlot} />
            <RushPeriodsCard results={results} loading={loading} error={error} />
            <RushTrophiesCard trophies={results?.trophies ?? []} />
            <RushMapsCard accessToken={accessToken} userId={userId} onMapSelect={onMapSelect} />
        </div>
    )
}
