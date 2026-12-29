import mapPoints from './rushRating/map_points.json'
import mapPointsEmpty from './rushRating/map_points_empty.json'
import periodErrors from './rushRating/period_errors.json'
import periodMonthFinal from './rushRating/period_month_final.json'
import periodMonthOpen from './rushRating/period_month_open.json'
import periodMonthProvisional from './rushRating/period_month_provisional.json'
import periodMonthRising from './rushRating/period_month_rising.json'
import periodYearOpen from './rushRating/period_year_open.json'
import ratings from './rushRating/ratings.json'
import ratingsEmpty from './rushRating/ratings_empty.json'
import ratingsSignedIn from './rushRating/ratings_signed_in.json'
import user from './rushRating/user.json'
import userHistory from './rushRating/user_history.json'
import userMaps from './rushRating/user_maps.json'
import userUnranked from './rushRating/user_unranked.json'
import winners from './rushRating/winners.json'
import winnersEmpty from './rushRating/winners_empty.json'
import winnersProvisional from './rushRating/winners_provisional.json'
import type {
    RushMapPoints,
    RushPeriodErrorCode,
    RushRatings,
    RushRisingPeriod,
    RushScorePeriod,
    RushUser,
    RushUserHistory,
    RushUserMaps,
    RushWinners,
} from '@/app/utils/api'

export interface RushRatingSuccessFixtures {
    ratings: RushRatings
    ratingsEmpty: RushRatings
    ratingsSignedIn: RushRatings
    periodMonthOpen: RushScorePeriod
    periodMonthRising: RushRisingPeriod
    periodMonthProvisional: RushScorePeriod
    periodMonthFinal: RushScorePeriod
    periodYearOpen: RushScorePeriod
    winners: RushWinners
    winnersEmpty: RushWinners
    winnersProvisional: RushWinners
    user: RushUser
    userUnranked: RushUser
    userMaps: RushUserMaps
    userHistory: RushUserHistory
    mapPoints: RushMapPoints
    mapPointsEmpty: RushMapPoints
}

export type RushRatingFixtureName = keyof RushRatingSuccessFixtures

export interface RushPeriodErrorEntry {
    request: string
    status: number
    body: {
        success: false
        error: string
        code: RushPeriodErrorCode
    }
}

interface FixtureEntry {
    file: string
    route: string
    body: unknown
}

const RATINGS_ROUTE = 'GET /v2/rush/ratings'
const PERIOD_ROUTE = 'GET /v2/rush/periods/:key'
const WINNERS_ROUTE = 'GET /v2/rush/winners'
const USER_ROUTE = 'GET /v2/rush/users/:id'
const MAP_ROUTE = 'GET /v2/rush/maps/:map'

export const RUSH_RATING_FIXTURES: Record<RushRatingFixtureName, FixtureEntry> = {
    ratings: { file: 'ratings.json', route: RATINGS_ROUTE, body: ratings },
    ratingsEmpty: { file: 'ratings_empty.json', route: RATINGS_ROUTE, body: ratingsEmpty },
    ratingsSignedIn: { file: 'ratings_signed_in.json', route: RATINGS_ROUTE, body: ratingsSignedIn },
    periodMonthOpen: { file: 'period_month_open.json', route: PERIOD_ROUTE, body: periodMonthOpen },
    periodMonthRising: { file: 'period_month_rising.json', route: `${PERIOD_ROUTE}?race=rising`, body: periodMonthRising },
    periodMonthProvisional: { file: 'period_month_provisional.json', route: PERIOD_ROUTE, body: periodMonthProvisional },
    periodMonthFinal: { file: 'period_month_final.json', route: PERIOD_ROUTE, body: periodMonthFinal },
    periodYearOpen: { file: 'period_year_open.json', route: PERIOD_ROUTE, body: periodYearOpen },
    winners: { file: 'winners.json', route: WINNERS_ROUTE, body: winners },
    winnersEmpty: { file: 'winners_empty.json', route: WINNERS_ROUTE, body: winnersEmpty },
    winnersProvisional: { file: 'winners_provisional.json', route: WINNERS_ROUTE, body: winnersProvisional },
    user: { file: 'user.json', route: USER_ROUTE, body: user },
    userUnranked: { file: 'user_unranked.json', route: USER_ROUTE, body: userUnranked },
    userMaps: { file: 'user_maps.json', route: `${USER_ROUTE}/maps`, body: userMaps },
    userHistory: { file: 'user_history.json', route: `${USER_ROUTE}/history`, body: userHistory },
    mapPoints: { file: 'map_points.json', route: MAP_ROUTE, body: mapPoints },
    mapPointsEmpty: { file: 'map_points_empty.json', route: MAP_ROUTE, body: mapPointsEmpty },
}

export const RUSH_PERIOD_ERRORS_FILE = 'period_errors.json'

function jsonResponse(body: unknown, status: number): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })
}

export function rushRatingFixture<K extends RushRatingFixtureName>(name: K): RushRatingSuccessFixtures[K] {
    const body = RUSH_RATING_FIXTURES[name].body as { data: RushRatingSuccessFixtures[K] }
    return structuredClone(body.data)
}

export function rushRatingFixtureResponse(name: RushRatingFixtureName): Response {
    return jsonResponse(RUSH_RATING_FIXTURES[name].body, 200)
}

export function rushPeriodErrors(): RushPeriodErrorEntry[] {
    return structuredClone(periodErrors as RushPeriodErrorEntry[])
}

export function rushPeriodError(code: RushPeriodErrorCode): RushPeriodErrorEntry {
    const entry = rushPeriodErrors().find(candidate => candidate.body.code === code)
    if (!entry) throw new Error(`no rush period error fixture for ${code}`)
    return entry
}

export function rushPeriodErrorResponse(code: RushPeriodErrorCode): Response {
    const { body, status } = rushPeriodError(code)
    return jsonResponse(body, status)
}
