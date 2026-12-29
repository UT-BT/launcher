import { fetchDailyMapUser, type DailyMapUser } from '@/app/utils/dailyMapApi'
import { useAsync } from '@/app/hooks/useAsync'

export function useDailyMapUser(accessToken: string, userId: string | number, refreshKey: number): DailyMapUser | null {
    const { data } = useAsync<DailyMapUser>(
        signal => fetchDailyMapUser(accessToken, userId, signal),
        [accessToken, userId, refreshKey],
    )
    return data?.user_id === String(userId) ? data : null
}
