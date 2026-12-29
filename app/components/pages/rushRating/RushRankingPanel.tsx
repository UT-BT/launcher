import type { ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatTimeAgo } from '@/app/utils/format'
import type { RushHolder } from '@/app/utils/api'
import { ownRowOffPage } from './rankingView'
import { PODIUM_PLACES, PodiumSkeleton, RushPodium, type PodiumFace } from './RushPodium'
import { RushRankingFace, RushRankingTable, type RushRankedRow, type RushRankingLayout } from './RushRankingTable'
import { RushListPaging, RushLoadError, RushRefreshError } from './RushListParts'
import { useRushRanking, type RushRankingOptions } from './useRushRanking'

const EMPTY_MESSAGES = {
    'not-calculated': 'The first ranking is not ready yet. Check back soon.',
    'no-match': 'No rushers match your search.',
    empty: 'No ranked rushers yet.',
}

interface RushRankingPanelProps<Row, About> extends RushRankingOptions<Row, About> {
    layout: RushRankingLayout<Row>
    podium: (row: Row) => PodiumFace
    compact?: boolean
    holders?: readonly RushHolder[]
    emptyMessage?: string
    children?: ReactNode
}

export function RushRankingPanel<Row extends RushRankedRow, About>({
    layout, podium, compact, holders, emptyMessage = EMPTY_MESSAGES.empty, children, ...options
}: RushRankingPanelProps<Row, About>) {
    const { state, onStateChange, viewerId } = options.list
    const ranking = useRushRanking(options)
    const { cache, status } = ranking

    const setSearch = (search: string) => onStateChange(prev => ({ ...prev, search, currentPage: 1 }))
    const ownRow = ownRowOffPage(cache, viewerId, status)
    const atTop = state.currentPage === 1 && !state.search.trim()
    const leaders = atTop && status === 'rows' ? cache.rows.filter(row => row.rank <= PODIUM_PLACES) : []
    const listed = status !== 'rows' ? [] : cache.rows.slice(leaders.length)

    return (
        <>
            {atTop && status === 'loading' && <PodiumSkeleton compact={compact} />}
            {leaders.length > 0 && (
                <RushPodium label={`Top ${leaders.length}: ${layout.label}`} rows={leaders} face={podium} viewerId={viewerId} holders={holders} compact={compact} />
            )}

            {children}

            <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="relative flex-1 min-w-48 max-w-xs">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                    <input
                        type="text"
                        placeholder="Search for a rusher..."
                        aria-label="Search for a rusher"
                        value={state.search}
                        onChange={event => setSearch(event.target.value)}
                        className={cn(
                            'w-full pl-9 pr-3 py-2 touch:min-h-11 bg-card/50 border border-hairline/10 rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent-500/50 focus:bg-card/80 transition-colors',
                            state.search && 'pr-9 touch:pr-12',
                        )}
                    />
                    {state.search && (
                        <button
                            type="button"
                            onClick={() => setSearch('')}
                            aria-label="Clear search"
                            className="absolute right-2 touch:right-0 top-1/2 -translate-y-1/2 inline-flex items-center justify-center p-1 touch:size-11 rounded hover:bg-hairline/10 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                            <X className="size-3.5" />
                        </button>
                    )}
                </div>
                {cache.calculatedAt && (
                    <p className="text-xs text-muted-foreground">
                        Updated <time dateTime={cache.calculatedAt}>{formatTimeAgo(cache.calculatedAt)}</time>
                    </p>
                )}
            </div>

            {ranking.refreshFailed && <RushRefreshError>The ranking could not be refreshed.</RushRefreshError>}

            {ownRow && (
                <section aria-label={`Your place: ${layout.label}`} className="shrink-0 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 sm:px-4">
                    <RushRankingFace row={ownRow} layout={layout} viewerId={viewerId} prominent />
                </section>
            )}

            {status === 'error' ? (
                <RushLoadError onRetry={ranking.retry}>The ranking could not be loaded.</RushLoadError>
            ) : status === 'rows' && listed.length === 0 ? null : (
                <RushRankingTable
                    layout={layout}
                    rows={listed}
                    holders={holders}
                    viewerId={viewerId}
                    loading={status === 'loading'}
                    emptyMessage={status === 'loading' || status === 'rows' ? '' : { ...EMPTY_MESSAGES, empty: emptyMessage }[status]}
                    placeholderRows={ranking.pageSize}
                    dimmed={ranking.turningPage}
                />
            )}

            <RushListPaging ranking={ranking} state={state} onStateChange={onStateChange} />
        </>
    )
}
