import { fetchRushUser, type UserSummary } from '@/app/utils/api'
import { useAsync } from '@/app/hooks/useAsync'
import { hasRushResults } from './rushResults'

export function useHasRushResults(
    accessToken: string,
    userId: string | number,
    summary: UserSummary | null,
    refreshKey: number,
): boolean | null {
    const rated = (summary?.rush?.rating ?? 0) > 0
    const { data, error } = useAsync<boolean>(
        async signal => hasRushResults(await fetchRushUser(accessToken, userId, signal)),
        [accessToken, userId, refreshKey],
        { enabled: summary != null && !rated },
    )
    if (rated) return true
    return data ?? (error ? false : null)
}
