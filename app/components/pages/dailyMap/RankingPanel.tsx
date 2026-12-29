import type { ReactNode } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ownRowOffPage } from '@/app/components/pages/rushRating/rankingView'
import { RushListPaging, RushLoadError, RushRefreshError } from '@/app/components/pages/rushRating/RushListParts'
import { RushRankingFace, RushRankingTable, type RushRankedRow, type RushRankingLayout } from '@/app/components/pages/rushRating/RushRankingTable'
import { useRushRanking, type RushRankingOptions } from '@/app/components/pages/rushRating/useRushRanking'

const TOUCH_LINKS = 'touch:[&_a]:min-h-11'

interface RankingPanelProps<Row, About> extends RushRankingOptions<Row, About> {
    layout: RushRankingLayout<Row>
    emptyMessage: string
    heading?: ReactNode
}

export function RankingPanel<Row extends RushRankedRow, About>({ layout, emptyMessage, heading, ...options }: RankingPanelProps<Row, About>) {
    const { state, onStateChange, viewerId } = options.list
    const ranking = useRushRanking(options)
    const { cache, status } = ranking
    const ownRow = ownRowOffPage(cache, viewerId, status)
    const setSearch = (search: string) => onStateChange(prev => ({ ...prev, search, currentPage: 1 }))

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
                {heading}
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
            </div>

            {ranking.refreshFailed && <RushRefreshError>The leaderboard could not be refreshed.</RushRefreshError>}

            {ownRow && (
                <section aria-label={`Your place: ${layout.label}`} className={cn('shrink-0 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 sm:px-4', TOUCH_LINKS)}>
                    <RushRankingFace row={ownRow} layout={layout} viewerId={viewerId} prominent />
                </section>
            )}

            {status === 'error' ? (
                <RushLoadError onRetry={ranking.retry}>The leaderboard could not be loaded.</RushLoadError>
            ) : (
                <div className={TOUCH_LINKS}>
                    <RushRankingTable
                        layout={layout}
                        rows={status === 'rows' ? cache.rows : []}
                        viewerId={viewerId}
                        loading={status === 'loading'}
                        emptyMessage={state.search.trim() ? 'No rushers match your search.' : emptyMessage}
                        placeholderRows={ranking.pageSize}
                        dimmed={ranking.turningPage}
                    />
                </div>
            )}

            <RushListPaging ranking={ranking} state={state} onStateChange={onStateChange} />
        </>
    )
}
