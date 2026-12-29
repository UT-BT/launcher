import { useCallback } from 'react'
import { EMPTY_RANKING_CACHE, type RankingCache } from '@/app/components/pages/rushRating/rankingView'
import type { RushList } from '@/app/components/pages/rushRating/useRushList'
import type { DailyMapPageCaches, DailyMapTabProps } from './DailyMapPage.types'

type ListCaches = Required<Omit<DailyMapPageCaches, 'today'>>

type ListOf<Cache> = Cache extends RankingCache<infer Row, infer About> ? RushList<Row, About> : never

export function useDailyMapList<Name extends keyof ListCaches>(
    { accessToken, viewerId, state, onStateChange, caches, onCachesChange, refreshCount, onListLoading }: DailyMapTabProps, name: Name,
): ListOf<ListCaches[Name]> {
    const onCacheChange = useCallback((cache: ListCaches[Name]) => onCachesChange(prev => ({ ...prev, [name]: cache })), [onCachesChange, name])
    return {
        accessToken,
        viewerId,
        state,
        onStateChange,
        cache: caches[name] ?? EMPTY_RANKING_CACHE,
        onCacheChange,
        refreshCount,
        onLoadingChange: onListLoading,
    } as ListOf<ListCaches[Name]>
}
