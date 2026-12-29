import type { RushAwardedPeriod, RushHolder, RushPeriodKind, RushProvisionalWinner, RushRatingRow, RushRisingRow, RushScoreRow } from '@/app/utils/api'
import type { RankedPeriod } from './periodView'
import type { TitleRace } from './titleRaces'
import { EMPTY_RANKING_CACHE, type RankingCache } from './rankingView'

export interface RushListPlace {
    search: string
    currentPage: number
}

export interface RushListState extends RushListPlace {
    pageSizePreference: number | 'auto'
}

export interface RushRatingPageState {
    pageSizePreference: number | 'auto'
    main: RushListPlace
    rising: RushListPlace
}

export interface RushListCaches {
    overall: RankingCache<RushRatingRow>
    month: RankingCache<RushScoreRow, RankedPeriod>
    rising: RankingCache<RushRisingRow, RankedPeriod>
    year: RankingCache<RushScoreRow, RankedPeriod>
    winners: RankingCache<RushAwardedPeriod, RushHolder[]>
}

export interface RushRatingPageCaches extends RushListCaches {
    likelyWinners: Partial<Record<RushPeriodKind, RushProvisionalWinner | null>>
    races: TitleRace[] | null
    holders: RushHolder[]
    bonusPeriod?: string
}

const LIST_START: RushListPlace = { search: '', currentPage: 1 }

export const DEFAULT_RUSH_RATING_STATE: RushRatingPageState = {
    pageSizePreference: 'auto',
    main: LIST_START,
    rising: LIST_START,
}

export const DEFAULT_RUSH_RATING_CACHES: RushRatingPageCaches = {
    overall: EMPTY_RANKING_CACHE,
    month: EMPTY_RANKING_CACHE,
    rising: EMPTY_RANKING_CACHE,
    year: EMPTY_RANKING_CACHE,
    winners: EMPTY_RANKING_CACHE,
    likelyWinners: {},
    races: null,
    holders: [],
}

export interface RushRefresh {
    count: number
    onLoadingChange: (list: keyof RushListCaches, loading: boolean) => void
}

export interface RushTabProps {
    accessToken: string
    viewerId: string | null
    state: RushRatingPageState
    onStateChange: (updater: (prev: RushRatingPageState) => RushRatingPageState) => void
    caches: RushRatingPageCaches
    onCachesChange: (updater: (prev: RushRatingPageCaches) => RushRatingPageCaches) => void
    refresh: RushRefresh
}

export interface RushPeriodTabProps extends RushTabProps {
    period: string | undefined
}
