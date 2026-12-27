import { useEffect, useState } from 'react'
import type { RushListParams } from '@/app/utils/api'
import { useAutoPageSize } from '@/app/hooks/useAutoPageSize'
import { useRefreshCooldown } from '@/app/hooks/useRefreshCooldown'
import { useRegisterPageRefresh } from '@/app/components/navigation/PageRefreshContext'
import { useNavScrollRestore } from '@/app/components/navigation/useNavScrollRestore'
import { cachedRanking, pageCount, rankingStatus, type Ranking, type RankingCache, type RankingStatus } from './rankingView'
import type { RushRatingPageState } from './RushRatingPage.types'

const SEARCH_DEBOUNCE_MS = 200
const ROW_HEIGHT_PX = 64
const PAGE_CHROME_PX = 380
const MIN_AUTO_ROWS = 10
const MAX_AUTO_ROWS = 60

function rowsThatFit(): number {
    const rows = Math.floor((window.innerHeight - PAGE_CHROME_PX) / ROW_HEIGHT_PX)
    return Math.min(MAX_AUTO_ROWS, Math.max(MIN_AUTO_ROWS, rows))
}

export type FetchRanking<Row> = (accessToken: string, params: RushListParams, signal: AbortSignal) => Promise<Ranking<Row>>

export interface RushRankingOptions<Row> {
    fetchRanking: FetchRanking<Row>
    accessToken: string
    viewerId: string | null
    state: RushRatingPageState
    onStateChange: (updater: (prev: RushRatingPageState) => RushRatingPageState) => void
    cache: RankingCache<Row>
    onCacheChange: (cache: RankingCache<Row>) => void
}

export interface RushRankingResult {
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

export function useRushRanking<Row>({
    fetchRanking, accessToken, viewerId, state, onStateChange, cache, onCacheChange,
}: RushRankingOptions<Row>): RushRankingResult {
    const autoPageSize = useAutoPageSize(rowsThatFit)
    const pageSize = state.pageSizePreference === 'auto' ? autoPageSize : state.pageSizePreference
    const cooldown = useRefreshCooldown()

    const typed = state.search.trim()
    const [search, setSearch] = useState(typed)
    useEffect(() => {
        const timer = setTimeout(() => setSearch(typed), SEARCH_DEBOUNCE_MS)
        return () => clearTimeout(timer)
    }, [typed])

    const [attempt, setAttempt] = useState(0)
    const [settled, setSettled] = useState<{ key: string; failed: boolean } | null>(null)

    const listKey = JSON.stringify([search, pageSize, viewerId])
    const requestKey = JSON.stringify([listKey, state.currentPage, attempt])
    const request = { listKey, page: state.currentPage, pageSize, search }

    useEffect(() => {
        const controller = new AbortController()
        const params = { limit: pageSize, offset: (state.currentPage - 1) * pageSize, search: search || undefined }
        fetchRanking(accessToken, params, controller.signal)
            .then(ranking => {
                if (controller.signal.aborted) return
                onCacheChange(cachedRanking(ranking, { listKey, page: state.currentPage }))
                setSettled({ key: requestKey, failed: false })
            })
            .catch(() => {
                if (!controller.signal.aborted) setSettled({ key: requestKey, failed: true })
            })
        return () => controller.abort()
    }, [fetchRanking, accessToken, search, pageSize, state.currentPage, listKey, requestKey, onCacheChange])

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
    useRegisterPageRefresh({
        onRefresh: () => { cooldown.trigger(retry) },
        refreshing: loading,
        disabled: !cooldown.canRefresh,
        tooltip: cooldown.canRefresh ? 'Refresh Data' : `Wait ${cooldown.remainingSeconds}s`,
    })

    return {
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
