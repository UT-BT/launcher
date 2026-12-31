import type { ReactNode } from 'react'
import type { RushHolder } from '@/app/utils/api'
import { RACE_SLOTS } from './raceSlots'
import { ownRowOffPage } from './rankingView'
import { PODIUM_PLACES, PodiumSkeleton, RushPodium, type PodiumFace } from './RushPodium'
import { RushRankingFace, RushRankingTable, type RushRankedRow, type RushRankingLayout } from './RushRankingTable'
import { RushListPaging, RushListToolbar, RushLoadError, RushRefreshError } from './RushListParts'
import { useRushRanking, type RushRankingOptions } from './useRushRanking'

const EMPTY_MESSAGES = {
    'not-calculated': 'The first ranking is not ready yet. Check back soon.',
    'no-match': 'No rushers match your search.',
    empty: 'No ranked rushers yet.',
}

export interface BesideOptions {
    showsOwnPlace: boolean
    noOwnPlace: string
}

interface RushRankingPanelProps<Row, About> extends RushRankingOptions<Row, About> {
    layout: RushRankingLayout<Row>
    podium: (row: Row) => PodiumFace
    beside?: BesideOptions
    holders?: readonly RushHolder[]
    emptyMessage?: string
    children?: ReactNode
}

export function RushRankingPanel<Row extends RushRankedRow, About>({
    layout, podium, beside, holders, emptyMessage = EMPTY_MESSAGES.empty, children, ...options
}: RushRankingPanelProps<Row, About>) {
    const { state, onStateChange, viewerId } = options.list
    const ranking = useRushRanking(options)
    const { cache, status } = ranking

    const ownRow = ownRowOffPage(cache, viewerId, status) ?? (beside?.showsOwnPlace ? cache.me : null)
    const missesOwnRow = beside?.showsOwnPlace && !ownRow && cache.listId !== null
    const atTop = state.currentPage === 1 && !state.search.trim()
    const leaders = atTop && status === 'rows' ? cache.rows.filter(row => row.rank <= PODIUM_PLACES) : []
    const listed = status !== 'rows' ? [] : cache.rows.slice(leaders.length)
    const compact = beside !== undefined

    return (
        <>
            {atTop && status === 'loading' && <div className={RACE_SLOTS.podium}><PodiumSkeleton compact={compact} /></div>}
            {leaders.length > 0 && (
                <div className={RACE_SLOTS.podium}>
                    <RushPodium label={`Top ${leaders.length}: ${layout.label}`} rows={leaders} face={podium} viewerId={viewerId} holders={holders} compact={compact} />
                </div>
            )}

            {children}

            {!beside && <RushListToolbar state={state} onStateChange={onStateChange} calculatedAt={cache.calculatedAt} />}

            {ranking.refreshFailed && <div className={RACE_SLOTS.notice}><RushRefreshError>The ranking could not be refreshed.</RushRefreshError></div>}

            {(ownRow || missesOwnRow) && (
                <section aria-label={`Your place: ${layout.label}`} className={`${RACE_SLOTS.own} grid shrink-0 grid-cols-1 items-center rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3 py-2.5 sm:px-4`}>
                    {ownRow
                        ? <RushRankingFace row={ownRow} layout={layout} viewerId={viewerId} prominent />
                        : <p className="text-sm text-muted-foreground">{beside?.noOwnPlace}</p>}
                </section>
            )}

            {status === 'error' ? (
                <div className={RACE_SLOTS.ranking}><RushLoadError onRetry={ranking.retry}>The ranking could not be loaded.</RushLoadError></div>
            ) : status === 'rows' && listed.length === 0 ? null : (
                <div className={RACE_SLOTS.ranking}>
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
                </div>
            )}

            <div className={`${RACE_SLOTS.paging} empty:hidden`}><RushListPaging ranking={ranking} state={state} onStateChange={onStateChange} /></div>
        </>
    )
}
