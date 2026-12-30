import type { DailyMapDay, DailyMapPastDay } from '@/app/utils/dailyMapApi'
import type { DailyMapTodayCache } from '@/app/components/dailyMap/useDailyMapToday'
import type { RankingCache } from '@/app/components/pages/rushRating/rankingView'
import type { RushListState } from '@/app/components/pages/rushRating/RushRatingPage.types'
import type { BoardRow, DayRow } from './rankings'

export type DailyMapPageState = RushListState

export interface DailyMapPageCaches {
    today?: DailyMapTodayCache
    day?: RankingCache<DayRow, DailyMapDay>
    board?: RankingCache<BoardRow, string>
    past?: RankingCache<DailyMapPastDay>
}

export const DEFAULT_DAILY_MAP_STATE: DailyMapPageState = { search: '', currentPage: 1, pageSizePreference: 'auto' }

export const DEFAULT_DAILY_MAP_CACHES: DailyMapPageCaches = {}

export interface DailyMapPageProps {
    state: DailyMapPageState
    onStateChange: (updater: (prev: DailyMapPageState) => DailyMapPageState) => void
    caches: DailyMapPageCaches
    onCachesChange: (updater: (prev: DailyMapPageCaches) => DailyMapPageCaches) => void
    onMapSelect: (mapName: string) => void
}

export interface DailyMapTabProps extends DailyMapPageProps {
    accessToken: string
    viewerId: string | null
    refreshCount: number
    onListLoading: (loading: boolean) => void
}
