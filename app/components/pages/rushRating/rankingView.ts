export interface Ranking<Row, About = null> {
    calculated_at: string | null
    total: number
    rows: Row[]
    me: Row | null
    about?: About
}

export interface RankingCache<Row, About = null> {
    rows: Row[]
    me: Row | null
    total: number
    calculatedAt: string | null
    about: About | null
    listId: string | null
    listKey: string | null
    page: number
}

export interface RankingRequest {
    listId: string
    listKey: string
    page: number
    pageSize: number
    search: string
}

export type RankingStatus = 'loading' | 'error' | 'not-calculated' | 'empty' | 'no-match' | 'rows'

export const EMPTY_RANKING_CACHE: RankingCache<never, never> = {
    rows: [],
    me: null,
    total: 0,
    calculatedAt: null,
    about: null,
    listId: null,
    listKey: null,
    page: 1,
}

export function cachedRanking<Row, About>(
    ranking: Ranking<Row, About>, { listId, listKey, page }: Pick<RankingRequest, 'listId' | 'listKey' | 'page'>,
): RankingCache<Row, About> {
    return {
        rows: ranking.rows,
        me: ranking.me,
        total: ranking.total,
        calculatedAt: ranking.calculated_at,
        about: ranking.about ?? null,
        listId,
        listKey,
        page,
    }
}

export function cacheOfList<Row, About>(cache: RankingCache<Row, About>, listId: string): RankingCache<Row, About> {
    return cache.listId === listId ? cache : EMPTY_RANKING_CACHE
}

export function pageCount(total: number, pageSize: number): number {
    return Math.max(1, Math.ceil(total / pageSize))
}

export function rankingStatus(cache: RankingCache<unknown, unknown>, request: RankingRequest, failed: boolean): RankingStatus {
    const listed = cache.listKey === request.listKey
    if (failed && !(listed && cache.page === request.page)) return 'error'
    if (!listed) return 'loading'
    if (Math.max(request.page, cache.page) > pageCount(cache.total, request.pageSize)) return 'loading'
    if (cache.calculatedAt === null && cache.rows.length === 0) return 'not-calculated'
    if (cache.rows.length > 0) return 'rows'
    return request.search ? 'no-match' : 'empty'
}

export function ownRowOffPage<Row extends { user_id: string }>(
    { rows, me }: Pick<RankingCache<Row, unknown>, 'rows' | 'me'>, viewerId: string | null, status: RankingStatus,
): Row | null {
    if (!me || me.user_id !== viewerId) return null
    const onPage = status !== 'error' && rows.some(row => row.user_id === viewerId)
    return onPage ? null : me
}
