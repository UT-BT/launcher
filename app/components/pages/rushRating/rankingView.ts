export interface Ranking<Row> {
    calculated_at: string | null
    total: number
    rows: Row[]
    me: Row | null
}

export interface RankingCache<Row> {
    rows: Row[]
    me: Row | null
    total: number
    calculatedAt: string | null
    listKey: string | null
    page: number
}

export interface RankingRequest {
    listKey: string
    page: number
    pageSize: number
    search: string
}

export type RankingStatus = 'loading' | 'error' | 'not-calculated' | 'empty' | 'no-match' | 'rows'

export const EMPTY_RANKING_CACHE: RankingCache<never> = {
    rows: [],
    me: null,
    total: 0,
    calculatedAt: null,
    listKey: null,
    page: 1,
}

export function cachedRanking<Row>(ranking: Ranking<Row>, { listKey, page }: Pick<RankingRequest, 'listKey' | 'page'>): RankingCache<Row> {
    return {
        rows: ranking.rows,
        me: ranking.me,
        total: ranking.total,
        calculatedAt: ranking.calculated_at,
        listKey,
        page,
    }
}

export function pageCount(total: number, pageSize: number): number {
    return Math.max(1, Math.ceil(total / pageSize))
}

export function rankingStatus(cache: RankingCache<unknown>, request: RankingRequest, failed: boolean): RankingStatus {
    const listed = cache.listKey === request.listKey
    if (failed && !(listed && cache.page === request.page)) return 'error'
    if (!listed) return 'loading'
    if (cache.calculatedAt === null && cache.rows.length === 0) return 'not-calculated'
    if (request.page > pageCount(cache.total, request.pageSize)) return 'loading'
    if (cache.rows.length > 0) return 'rows'
    return request.search ? 'no-match' : 'empty'
}

export function ownRowOffPage<Row extends { user_id: string }>(
    { rows, me }: Pick<RankingCache<Row>, 'rows' | 'me'>, viewerId: string | null, status: RankingStatus,
): Row | null {
    if (!me || me.user_id !== viewerId) return null
    const onPage = status !== 'error' && rows.some(row => row.user_id === viewerId)
    return onPage ? null : me
}
