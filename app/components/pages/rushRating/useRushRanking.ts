import { useEffect, useState } from 'react'
import type { RushListParams } from '@/app/utils/api'
import { useAutoPageSize } from '@/app/hooks/useAutoPageSize'
import { useNavScrollRestore } from '@/app/components/navigation/useNavScrollRestore'
import { cachedRanking, cacheOfList, pageCount, rankingStatus, type Ranking, type RankingCache, type RankingStatus } from './rankingView'
import type { RushList } from './useRushList'

const SEARCH_DEBOUNCE_MS = 200
const ROW_HEIGHT_PX = 64
const PAGE_CHROME_PX = 380
const MIN_AUTO_ROWS = 10
const MAX_AUTO_ROWS = 60

function rowsThatFit(): number {
    const rows = Math.floor((window.innerHeight - PAGE_CHROME_PX) / ROW_HEIGHT_PX)
    return Math.min(MAX_AUTO_ROWS, Math.max(MIN_AUTO_ROWS, rows))
}

export type FetchRanking<Row, About = null> = (accessToken: string, params: RushListParams, signal: AbortSignal) => Promise<Ranking<Row, About>>

export interface RushRankingOptions<Row, About = null> {
    listId: string
    list: RushList<Row, About>
    fetchRanking: FetchRanking<Row, About>
}

export interface RushRankingResult<Row, About> {
    cache: RankingCache<Row, About>
    status: RankingStatus
    turningPage: boolean
    refreshFailed: boolean
    page: number
    totalPages: number
    pageSize: number
    autoPageSize: number
    hasPages: boolean
    retry: () => void
}

export function useRushRanking<Row, About>({ listId, list, fetchRanking }: RushRankingOptions<Row, About>): RushRankingResult<Row, About> {
    const { accessToken, viewerId, state, onStateChange, onCacheChange, refreshCount, onLoadingChange } = list
    const cache = cacheOfList(list.cache, listId)
    const autoPageSize = useAutoPageSize(rowsThatFit)
    const pageSize = state.pageSizePreference === 'auto' ? autoPageSize : state.pageSizePreference

    const typed = state.search.trim()
    const [search, setSearch] = useState(typed)
    useEffect(() => {
        const timer = setTimeout(() => setSearch(typed), SEARCH_DEBOUNCE_MS)
        return () => clearTimeout(timer)
    }, [typed])

    const [attempt, setAttempt] = useState(0)
    const [settled, setSettled] = useState<{ key: string; failed: boolean } | null>(null)

    const listKey = JSON.stringify([listId, search, pageSize, viewerId])
    const requestKey = JSON.stringify([listKey, state.currentPage, attempt, refreshCount])
    const request = { listId, listKey, page: state.currentPage, pageSize, search }

    useEffect(() => {
        const controller = new AbortController()
        const params = { limit: pageSize, offset: (state.currentPage - 1) * pageSize, search: search || undefined }
        fetchRanking(accessToken, params, controller.signal)
            .then(ranking => {
                if (controller.signal.aborted) return
                onCacheChange(cachedRanking(ranking, { listId, listKey, page: state.currentPage }))
                setSettled({ key: requestKey, failed: false })
            })
            .catch(() => {
                if (!controller.signal.aborted) setSettled({ key: requestKey, failed: true })
            })
        return () => controller.abort()
    }, [fetchRanking, accessToken, search, pageSize, state.currentPage, listId, listKey, requestKey, onCacheChange])

    const loading = settled?.key !== requestKey
    const failed = !loading && settled.failed
    const status = rankingStatus(cache, request, failed)
    const listed = cache.listKey === listKey
    const totalPages = listed ? pageCount(cache.total, pageSize) : 1

    useEffect(() => {
        if (listed && state.currentPage > totalPages) onStateChange(prev => ({ ...prev, currentPage: totalPages }))
    }, [listed, state.currentPage, totalPages, onStateChange])

    const retry = () => setAttempt(count => count + 1)

    useNavScrollRestore(status !== 'loading' && status !== 'error')

    useEffect(() => {
        onLoadingChange(loading)
        return () => onLoadingChange(false)
    }, [loading, onLoadingChange])

    return {
        cache,
        status,
        turningPage: status === 'rows' && cache.page !== state.currentPage,
        refreshFailed: failed && status !== 'error',
        page: Math.min(state.currentPage, totalPages),
        totalPages,
        pageSize,
        autoPageSize,
        hasPages: listed && cache.total > 0,
        retry,
    }
}
