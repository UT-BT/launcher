import type { DailyMapBoard } from '@/app/utils/dailyMapApi'
import { counted } from '@/app/components/dailyMap/dailyMapStatus'
import { UnverifiedMark } from '@/app/components/dailyMap/UnverifiedMark'
import { CapTimeLink } from '@/app/components/shared/CapTimeLink'
import type { RushRankingLayout } from '@/app/components/pages/rushRating/RushRankingTable'
import type { BoardRow, DayRow } from './rankings'

const NUMBER = 'font-mono tabular-nums'

function DayTime({ row }: { row: DayRow }) {
    return (
        <CapTimeLink
            capId={row.cap_id}
            seconds={row.cap_time_seconds}
            className={`${NUMBER} inline-flex items-center touch:min-h-11 font-bold text-foreground`}
        />
    )
}

export function dayLayout(winningSeconds?: number): RushRankingLayout<DayRow> {
    const mark = (row: DayRow) => <UnverifiedMark row={row} winningSeconds={winningSeconds} />
    return {
        label: 'Leaderboard of the day',
        columns: [
            {
                id: 'time', label: 'Time', tier: 'essential', width: '18rem', required: true,
                cell: row => (
                    <span className="relative inline-flex items-center">
                        <span className="absolute right-full mr-3 inline-flex">{mark(row)}</span>
                        <DayTime row={row} />
                    </span>
                ),
            },
        ],
        cardValue: row => <DayTime row={row} />,
        cardNote: mark,
    }
}

const VALUES: Record<DailyMapBoard, { label: string; value: string }> = {
    streak: { label: 'Current streaks', value: 'Streak' },
    month: { label: 'Maps capped in the month', value: 'Capped' },
    total: { label: 'Maps capped, all time', value: 'Capped' },
}

export function boardLayout(board: DailyMapBoard): RushRankingLayout<BoardRow> {
    const { label, value } = VALUES[board]
    const shown = (row: BoardRow) => counted(row.value, board === 'streak' ? 'day' : 'map')
    return {
        label,
        columns: [
            { id: 'value', label: value, tier: 'essential', width: '9rem', required: true, cell: row => <span className={`${NUMBER} font-bold text-foreground`}>{shown(row)}</span> },
            ...(board === 'streak' ? [{
                id: 'longest', label: 'Longest', tier: 'essential' as const, width: '9rem',
                cell: (row: BoardRow) => <span className={`${NUMBER} text-muted-foreground`}>{counted(row.longest ?? row.value, 'day')}</span>,
            }] : []),
            { id: 'wins', label: 'Wins', tier: 'essential', width: '7rem', cell: row => <span className={`${NUMBER} text-yellow-300`}>{row.wins.toLocaleString('en-US')}</span> },
        ],
        cardValue: shown,
        cardDetail: row => [
            ...(row.longest === null ? [] : [`Longest ${counted(row.longest, 'day')}`]),
            counted(row.wins, 'win'),
        ].join(' · '),
    }
}
