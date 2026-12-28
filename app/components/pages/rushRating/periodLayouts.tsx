import type { RushRisingRow, RushScoreRow } from '@/app/utils/api'
import { formatRush } from '@/app/utils/rush'
import { formatRushGain } from '@/app/components/pages/playerDetail/rushResults'
import type { RushRankingLayout } from './RushRankingTable'

const VALUE = 'font-mono tabular-nums font-bold text-foreground'
const DETAIL = 'font-mono tabular-nums text-muted-foreground'
const VALUE_WIDTH = '6rem'
const DETAIL_WIDTH = '10rem'

export function scoreLayout(label: string, countedMaps: number): RushRankingLayout<RushScoreRow> {
    return {
        label,
        columns: [
            {
                id: 'score', label: 'Score', tier: 'essential', width: VALUE_WIDTH, required: true,
                cell: row => <span className={VALUE}>{formatRush(row.score)}</span>,
            },
            {
                id: 'maps', label: 'Maps counted', tier: 'essential', width: DETAIL_WIDTH, required: true,
                cell: row => <span className={DETAIL}>{row.maps_counted} / {countedMaps}</span>,
            },
        ],
        cardValue: row => formatRush(row.score),
        cardNote: row => `${row.maps_counted} / ${countedMaps} maps`,
    }
}

function ratingChange({ rating_start, rating_end }: RushRisingRow): string {
    return `${formatRush(rating_start)} → ${formatRush(rating_end)}`
}

export function risingLayout(label: string): RushRankingLayout<RushRisingRow> {
    return {
        label,
        columns: [
            {
                id: 'gained', label: 'Gained', tier: 'essential', width: VALUE_WIDTH, required: true,
                cell: row => <span className={VALUE}>{formatRushGain(row.gained)}</span>,
            },
            {
                id: 'change', label: 'Before → after', tier: 'essential', width: DETAIL_WIDTH, required: true,
                cell: row => <span className={DETAIL}>{ratingChange(row)}</span>,
            },
        ],
        cardValue: row => formatRushGain(row.gained),
        cardNote: ratingChange,
    }
}
