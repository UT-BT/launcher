import type { RushRatingRow } from '@/app/utils/api'
import { firstPlaces, formatRush, RANK_CHANGE_DAYS, RUSH_COUNTED_MAPS } from '@/app/utils/rush'
import { fetchRushRatings } from '@/app/utils/rushApi'
import { HowItWorks } from './HowItWorks'
import { RankChange, RankChangeInDays, ShareBar } from './RushMarks'
import type { PodiumFace } from './RushPodium'
import { RushRankingPanel } from './RushRankingPanel'
import type { RushRankingLayout } from './RushRankingTable'
import type { RushTabProps } from './RushRatingPage.types'
import { TitleRacesRow } from './TitleRacesRow'
import { useRushList } from './useRushList'

const NUMBER = 'font-mono tabular-nums'

function overallLayout(topRating: number): RushRankingLayout<RushRatingRow> {
    return {
        label: 'Rush Rating ranking',
        columns: [
            {
                id: 'rating', label: 'Rush Rating', tier: 'essential', width: '12rem', required: true,
                cell: row => (
                    <span className="block space-y-1.5">
                        <span className={`${NUMBER} block text-base font-bold text-foreground`}>{formatRush(row.rating)}</span>
                        <ShareBar share={topRating > 0 ? row.rating / topRating : 0} />
                    </span>
                ),
            },
            { id: 'change', label: `${RANK_CHANGE_DAYS} days`, tier: 'essential', width: '6rem', cell: row => <RankChange change={row.rank_change} /> },
            { id: 'firsts', label: '1st places', tier: 'essential', width: '7rem', cell: row => <span className={`${NUMBER} text-yellow-300`}>{formatRush(row.firsts)}</span> },
            { id: 'podiums', label: 'Top 3', tier: 'essential', width: '6rem', cell: row => <span className={`${NUMBER} text-foreground`}>{formatRush(row.podiums)}</span> },
            { id: 'maps', label: 'Maps', tier: 'essential', width: '7rem', cell: row => <span className={`${NUMBER} text-muted-foreground`}>{row.maps_counted}/{RUSH_COUNTED_MAPS.overall}</span> },
        ],
        cardRankNote: row => <RankChange change={row.rank_change} />,
        cardValue: row => formatRush(row.rating),
        cardDetail: (row, own) => [
            firstPlaces(row.firsts),
            `${formatRush(row.podiums)} top 3`,
            `${row.maps_counted}/${RUSH_COUNTED_MAPS.overall} maps`,
            ...own && row.to_next !== null ? [`${formatRush(row.to_next)} to #${formatRush(row.rank - 1)}`] : [],
        ].join(' · '),
    }
}

function podiumFace(row: RushRatingRow): PodiumFace {
    return {
        value: formatRush(row.rating),
        unit: 'Rush Rating',
        detail: (
            <>
                <span className={NUMBER}>{firstPlaces(row.firsts)}</span>
                <span className={NUMBER}>{formatRush(row.podiums)} top 3</span>
                <RankChangeInDays change={row.rank_change} />
            </>
        ),
    }
}

export function OverallTab(props: RushTabProps) {
    const list = useRushList(props, 'overall')
    const topRating = props.caches.overall.rows.find(row => row.rank === 1)?.rating ?? props.caches.overall.rows[0]?.rating ?? 0

    return (
        <RushRankingPanel
            listId="overall"
            layout={overallLayout(topRating)}
            podium={podiumFace}
            holders={props.caches.holders}
            list={list}
            fetchRanking={fetchRushRatings}
        >
            <TitleRacesRow {...props} />
            <HowItWorks />
        </RushRankingPanel>
    )
}
