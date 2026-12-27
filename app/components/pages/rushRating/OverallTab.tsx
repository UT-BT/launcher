import { useCallback } from 'react'
import { fetchRushRatings, type RushRatingRow } from '@/app/utils/api'
import { formatRush } from '@/app/utils/rush'
import type { RankingCache } from './rankingView'
import { RushRankingPanel } from './RushRankingPanel'
import type { RushRankingLayout } from './RushRankingTable'
import type { RushTabProps } from './RushRatingPage.types'

const COUNTED_MAPS = 250

const OVERALL_LAYOUT: RushRankingLayout<RushRatingRow> = {
    label: 'Rush Rating ranking',
    columns: [
        {
            id: 'rating', label: 'Rush Rating', tier: 'essential', width: '10rem', required: true,
            cell: row => <span className="font-mono tabular-nums font-bold text-foreground">{formatRush(row.rating)}</span>,
        },
        {
            id: 'maps', label: 'Maps counted', tier: 'essential', width: '10rem',
            cell: row => <span className="font-mono tabular-nums text-muted-foreground">{row.maps_counted} / {COUNTED_MAPS}</span>,
        },
    ],
    cardValue: row => formatRush(row.rating),
    cardNote: row => `${row.maps_counted} / ${COUNTED_MAPS} maps`,
}

export function OverallTab({ accessToken, viewerId, state, onStateChange, caches, onCachesChange }: RushTabProps) {
    const setCache = useCallback(
        (overall: RankingCache<RushRatingRow>) => onCachesChange(prev => ({ ...prev, overall })),
        [onCachesChange],
    )

    return (
        <>
            <p className="max-w-4xl text-sm text-muted-foreground shrink-0">
                You earn points for your place on each map, and contested maps pay more. Points halve every year. Only your best {COUNTED_MAPS} maps count.
            </p>
            <RushRankingPanel
                layout={OVERALL_LAYOUT}
                fetchRanking={fetchRushRatings}
                accessToken={accessToken}
                viewerId={viewerId}
                state={state}
                onStateChange={onStateChange}
                cache={caches.overall}
                onCacheChange={setCache}
            />
        </>
    )
}
