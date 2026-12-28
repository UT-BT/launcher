import { useCallback, useMemo } from 'react'
import { listState, withListState, type RushListName } from './listState'
import type { RankingCache } from './rankingView'
import type { RushListState, RushRatingPageCaches, RushTabProps } from './RushRatingPage.types'

export type RushListStateChange = (updater: (prev: RushListState) => RushListState) => void

export interface RushList<Row, About = null> {
    accessToken: string
    viewerId: string | null
    state: RushListState
    onStateChange: RushListStateChange
    cache: RankingCache<Row, About>
    onCacheChange: (cache: RankingCache<Row, About>) => void
    refreshCount: number
    onLoadingChange: (loading: boolean) => void
}

export function useRushList<Name extends keyof RushRatingPageCaches>(
    { accessToken, viewerId, state, onStateChange, caches, onCachesChange, refresh }: RushTabProps, name: Name,
) {
    const list: RushListName = name === 'rising' ? 'rising' : 'main'
    const { count: refreshCount, onLoadingChange } = refresh

    const changeState = useCallback<RushListStateChange>(updater => onStateChange(prev => withListState(prev, list, updater)), [onStateChange, list])
    const changeCache = useCallback((cache: RushRatingPageCaches[Name]) => onCachesChange(prev => ({ ...prev, [name]: cache })), [onCachesChange, name])
    const changeLoading = useCallback((loading: boolean) => onLoadingChange(name, loading), [onLoadingChange, name])
    const shownState = useMemo(() => listState(state, list), [state, list])

    return {
        accessToken,
        viewerId,
        state: shownState,
        onStateChange: changeState,
        cache: caches[name],
        onCacheChange: changeCache,
        refreshCount,
        onLoadingChange: changeLoading,
    }
}
