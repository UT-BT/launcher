import { ApiError, type RushListParams } from '@/app/utils/api'
import {
    fetchDailyMapDay, fetchDailyMapDays, fetchDailyMapLeaderboard,
    type DailyMapBoard, type DailyMapBoardRow, type DailyMapDay, type DailyMapPastDay, type DailyMapRow,
} from '@/app/utils/dailyMapApi'
import type { Ranking } from '@/app/components/pages/rushRating/rankingView'

export type Ranked<Row> = Row & { rank: number }
export type DayRow = Ranked<DailyMapRow>
export type BoardRow = Ranked<DailyMapBoardRow>

type Fetch<Row, About = null> = (accessToken: string, params: RushListParams, signal?: AbortSignal) => Promise<Ranking<Row, About>>

const MISSING_CODES = ['daily_map_day_not_found', 'daily_map_month_invalid']

function ranked<Row extends { place: number }>(row: Row): Ranked<Row> {
    return { ...row, rank: row.place }
}

export function fetchDayRanking(key: string): Fetch<DayRow, DailyMapDay> {
    return async (accessToken, params, signal) => {
        const { day, total, rows, me } = await fetchDailyMapDay(accessToken, key, params, signal)
        return { calculated_at: null, total, rows: rows.map(ranked), me: me && ranked(me), about: day }
    }
}

export function fetchBoardRanking(board: DailyMapBoard, month: string | undefined): Fetch<BoardRow, string> {
    return async (accessToken, params, signal) => {
        const answer = await fetchDailyMapLeaderboard(accessToken, board, { ...params, month }, signal)
        return {
            calculated_at: null,
            total: answer.total,
            rows: answer.rows.map(ranked),
            me: answer.me && ranked(answer.me),
            about: answer.month ?? undefined,
        }
    }
}

export const fetchPastDays: Fetch<DailyMapPastDay> = async (accessToken, { limit, offset }, signal) => {
    const { total, rows } = await fetchDailyMapDays(accessToken, { limit, offset }, signal)
    return { calculated_at: null, total, rows, me: null }
}

export function isMissingPlace(error: unknown): boolean {
    return error instanceof ApiError && MISSING_CODES.includes(error.reason ?? '')
}
