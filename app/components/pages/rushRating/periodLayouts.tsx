import type { RushRisingRow, RushScoreRow } from '@/app/utils/api'
import { formatRush } from '@/app/utils/rush'
import { formatRushBonus, formatRushGain } from '@/app/components/pages/playerDetail/rushResults'
import type { PodiumFace } from './RushPodium'
import type { RushRankingLayout } from './RushRankingTable'

const VALUE = 'font-mono tabular-nums text-foreground'
const DETAIL = 'font-mono tabular-nums text-muted-foreground'
const VALUE_WIDTH = '6rem'
const DETAIL_WIDTH = '10rem'

function PodiumDetail({ children }: { children: string }) {
    return <span className="whitespace-nowrap tabular-nums">{children}</span>
}

function bonusNote({ bonus }: RushScoreRow): string | null {
    const shown = formatRushBonus(bonus)
    return shown && `${shown} bonus`
}

function mapsAndBonus(row: RushScoreRow, countedMaps: number): string {
    const bonus = bonusNote(row)
    return bonus ? `${row.maps_counted}/${countedMaps} · ${bonus}` : `${row.maps_counted}/${countedMaps} maps`
}

export function hasBonus(rows: readonly (RushScoreRow | null)[]): boolean {
    return rows.some(row => row !== null && formatRushBonus(row.bonus) !== null)
}

export function scoreLayout(label: string, countedMaps: number): RushRankingLayout<RushScoreRow> {
    return {
        label,
        columns: [
            {
                id: 'score', label: 'Rating', tier: 'essential', width: VALUE_WIDTH, required: true,
                cell: row => <span className={VALUE}>{formatRush(row.score)}</span>,
            },
            {
                id: 'maps', label: 'Maps', tier: 'essential', width: DETAIL_WIDTH, required: true,
                cell: row => {
                    const bonus = bonusNote(row)
                    return (
                        <span className={`${DETAIL} inline-flex flex-col items-center`}>
                            {row.maps_counted}/{countedMaps}
                            {bonus && <span className="text-[11px] leading-4">{bonus}</span>}
                        </span>
                    )
                },
            },
        ],
        cardValue: row => formatRush(row.score),
        cardNote: row => mapsAndBonus(row, countedMaps),
    }
}

export function scorePodium(countedMaps: number): (row: RushScoreRow) => PodiumFace {
    return row => ({
        value: formatRush(row.score),
        unit: 'Rating',
        detail: <PodiumDetail>{mapsAndBonus(row, countedMaps)}</PodiumDetail>,
    })
}

export function risingPodium(row: RushRisingRow): PodiumFace {
    return { value: formatRushGain(row.gained), unit: 'Rating gained', detail: <PodiumDetail>{ratingChange(row)}</PodiumDetail> }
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
