import type { RushRatingRow } from '@/app/utils/api'
import { formatRush } from '@/app/utils/rush'
import { fetchRushRatings } from '@/app/utils/rushApi'
import { RushRankingPanel } from './RushRankingPanel'
import type { RushRankingLayout } from './RushRankingTable'
import type { RushTabProps } from './RushRatingPage.types'
import { useRushList } from './useRushList'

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

export function OverallTab(props: RushTabProps) {
    const list = useRushList(props, 'overall')

    return (
        <>
            <p className="max-w-4xl text-sm text-muted-foreground shrink-0">
                You earn points for your place on each map, and contested maps pay more. Points halve every year. Only your best {COUNTED_MAPS} maps count.
            </p>
            <RushRankingPanel listId="overall" layout={OVERALL_LAYOUT} list={list} fetchRanking={fetchRushRatings} />
        </>
    )
}
