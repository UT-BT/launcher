import type { RushRisingRow, RushScoreRow } from '@/app/utils/api'
import { formatRush } from '@/app/utils/rush'
import { formatRushGain } from '@/app/components/pages/playerDetail/rushResults'
import { MapPips } from './RushMarks'
import type { PodiumFace } from './RushPodium'
import type { RushRankingLayout } from './RushRankingTable'

const VALUE = 'font-mono tabular-nums font-bold text-foreground'
const DETAIL = 'font-mono tabular-nums text-muted-foreground'
const VALUE_WIDTH = '6rem'
const DETAIL_WIDTH = '11rem'
const MOST_PIPS = 20

function MapsCounted({ counted, of }: { counted: number; of: number }) {
    return of <= MOST_PIPS
        ? <MapPips counted={counted} of={of} />
        : <span className={DETAIL}>{counted}/{of}</span>
}

export function scoreLayout(label: string, countedMaps: number): RushRankingLayout<RushScoreRow> {
    return {
        label,
        columns: [
            {
                id: 'score', label: 'Score', tier: 'essential', width: VALUE_WIDTH, required: true,
                cell: row => <span className={VALUE}>{formatRush(row.score)}</span>,
            },
            {
                id: 'maps', label: 'Maps', tier: 'essential', width: DETAIL_WIDTH, required: true,
                cell: row => <MapsCounted counted={row.maps_counted} of={countedMaps} />,
            },
        ],
        cardValue: row => formatRush(row.score),
        cardNote: row => `${row.maps_counted}/${countedMaps} maps`,
    }
}

export function scorePodium(countedMaps: number): (row: RushScoreRow) => PodiumFace {
    return row => ({ value: formatRush(row.score), unit: 'Score', detail: <MapsCounted counted={row.maps_counted} of={countedMaps} /> })
}

export function risingPodium(row: RushRisingRow): PodiumFace {
    return { value: formatRushGain(row.gained), unit: 'Rating gained', detail: <span className={DETAIL}>{ratingChange(row)}</span> }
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
