import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { ownRowOffPage } from '@/app/components/pages/rushRating/rankingView'
import { RushListPaging, RushListSearch, RushLoadError, RushRefreshError } from '@/app/components/pages/rushRating/RushListParts'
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

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
                {heading}
                <RushListSearch state={state} onStateChange={onStateChange} />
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
