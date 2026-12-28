import { ApiError, type RushListParams, type RushPeriodByRace, type RushRace } from '@/app/utils/api'
import { fetchRushPeriod, fetchRushWinners } from '@/app/utils/rushApi'
import { rankedPeriod, winnerOfPeriod, type RankedPeriod } from './periodView'
import type { Ranking } from './rankingView'

const MAX_AWARDED_PERIODS = 200

export type RaceRow<Race extends RushRace> = RushPeriodByRace[Race]['rows'][number]

export type PeriodRanking<Race extends RushRace> = Ranking<RaceRow<Race>, RankedPeriod>

export async function fetchPeriodRanking<Race extends RushRace>(
    accessToken: string, key: string, race: Race, params: RushListParams, signal?: AbortSignal,
): Promise<PeriodRanking<Race>> {
    const answer = await fetchRushPeriod(accessToken, key, { ...params, race }, signal)
    const { calculated_at, total, me } = answer
    const rows: RaceRow<Race>[] = answer.rows

    const kind = race === 'rising' ? 'rising' : answer.kind
    const winner = answer.state === 'open'
        ? null
        : winnerOfPeriod(await fetchRushWinners(accessToken, { limit: MAX_AWARDED_PERIODS }, signal), answer.key, kind)

    return { calculated_at, total, rows, me, about: rankedPeriod(answer, winner) }
}

export function isMissingPeriod(error: unknown): boolean {
    return error instanceof ApiError && error.reason === 'rush_period_not_found'
}
