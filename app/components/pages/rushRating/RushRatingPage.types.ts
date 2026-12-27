import type { RushRatingRow } from '@/app/utils/api'
import { EMPTY_RANKING_CACHE, type RankingCache } from './rankingView'

export interface RushRatingPageState {
    search: string
    currentPage: number
    pageSizePreference: number | 'auto'
}

export interface RushRatingPageCaches {
    overall: RankingCache<RushRatingRow>
}

export const DEFAULT_RUSH_RATING_STATE: RushRatingPageState = {
    search: '',
    currentPage: 1,
    pageSizePreference: 'auto',
}

export const DEFAULT_RUSH_RATING_CACHES: RushRatingPageCaches = {
    overall: EMPTY_RANKING_CACHE,
}

export interface RushTabProps {
    accessToken: string
    viewerId: string | null
    state: RushRatingPageState
    onStateChange: (updater: (prev: RushRatingPageState) => RushRatingPageState) => void
    caches: RushRatingPageCaches
    onCachesChange: (updater: (prev: RushRatingPageCaches) => RushRatingPageCaches) => void
}
