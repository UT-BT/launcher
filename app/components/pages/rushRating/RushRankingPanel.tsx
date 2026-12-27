import { AlertTriangle, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatTimeAgo } from '@/app/utils/format'
import { Button } from '@/app/components/ui/button'
import { PaginationBar } from '@/app/components/ui/pagination'
import { ownRowOffPage } from './rankingView'
import { RushRankingFace, RushRankingTable, type RushRankedRow, type RushRankingLayout } from './RushRankingTable'
import { useRushRanking, type RushRankingOptions } from './useRushRanking'

const EMPTY_MESSAGES = {
    'not-calculated': 'The first ranking is not ready yet. Check back soon.',
    'no-match': 'No rushers match your search.',
    empty: 'No ranked rushers yet.',
}

const TOUCH_SIZED_PAGINATION = cn(
    'shrink-0 touch:[&>div>div]:flex-wrap',
    'touch:[&_button]:min-h-11 touch:[&_button]:min-w-11 touch:[&_input]:min-h-11 touch:[&_select]:min-h-11',
)

interface RushRankingPanelProps<Row> extends RushRankingOptions<Row> {
    layout: RushRankingLayout<Row>
}

export function RushRankingPanel<Row extends RushRankedRow>({ layout, ...options }: RushRankingPanelProps<Row>) {
    const { state, onStateChange, cache, viewerId } = options
    const ranking = useRushRanking(options)
    const { status } = ranking

    const setSearch = (search: string) => onStateChange(prev => ({ ...prev, search, currentPage: 1 }))
    const ownRow = ownRowOffPage(cache, viewerId, status)

    return (
        <>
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

            {ranking.refreshFailed && (
                <p role="alert" className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-sm shrink-0">
                    The ranking could not be refreshed.
                </p>
            )}

            {ownRow && (
                <section aria-label="Your place" className="p-3 bg-card/50 border border-accent-500/30 rounded-xl shrink-0">
                    <RushRankingFace row={ownRow} layout={layout} viewerId={viewerId} />
                </section>
            )}

            {status === 'error' ? (
                <div role="alert" className="flex flex-col items-center justify-center gap-3 py-24 text-center">
                    <AlertTriangle className="size-10 text-muted-foreground/30" />
                    <p className="font-medium text-muted-foreground">The ranking could not be loaded.</p>
                    <Button variant="secondary" onClick={ranking.retry} className="touch:h-11">Try again</Button>
                </div>
            ) : (
                <RushRankingTable
                    layout={layout}
                    rows={status === 'rows' ? cache.rows : []}
                    viewerId={viewerId}
                    loading={status === 'loading'}
                    emptyMessage={status === 'loading' || status === 'rows' ? '' : EMPTY_MESSAGES[status]}
                    placeholderRows={ranking.pageSize}
                    dimmed={ranking.turningPage}
                />
            )}

            {ranking.hasPages && (
                <div className={TOUCH_SIZED_PAGINATION}>
                    <PaginationBar
                        page={ranking.page}
                        totalPages={ranking.totalPages}
                        pageSize={ranking.pageSize}
                        totalForCount={cache.total}
                        meta={state.search.trim() ? 'search' : undefined}
                        pageSizePreference={state.pageSizePreference}
                        autoPageSize={ranking.autoPageSize}
                        onPageChange={currentPage => onStateChange(prev => ({ ...prev, currentPage }))}
                        onPageSizeChange={pageSizePreference => onStateChange(prev => ({ ...prev, pageSizePreference, currentPage: 1 }))}
                    />
                </div>
            )}
        </>
    )
}
