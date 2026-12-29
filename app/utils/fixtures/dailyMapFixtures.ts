import admin from './dailyMap/admin.json'
import adminEmpty from './dailyMap/admin_empty.json'
import adminErrors from './dailyMap/admin_errors.json'
import day from './dailyMap/day.json'
import dayErrors from './dailyMap/day_errors.json'
import days from './dailyMap/days.json'
import leaderboardErrors from './dailyMap/leaderboard_errors.json'
import leaderboardMonth from './dailyMap/leaderboard_month.json'
import leaderboardStreak from './dailyMap/leaderboard_streak.json'
import leaderboardTotal from './dailyMap/leaderboard_total.json'
import mapDays from './dailyMap/map_days.json'
import mapDaysEmpty from './dailyMap/map_days_empty.json'
import rushPeriodBonus from './dailyMap/rush_period_bonus.json'
import rushUserBonus from './dailyMap/rush_user_bonus.json'
import todayCancelled from './dailyMap/today_cancelled.json'
import todayGoalReached from './dailyMap/today_goal_reached.json'
import todayLive from './dailyMap/today_live.json'
import todayLiveNotDone from './dailyMap/today_live_not_done.json'
import todayNoBonus from './dailyMap/today_no_bonus.json'
import todayNone from './dailyMap/today_none.json'
import todaySignedOut from './dailyMap/today_signed_out.json'
import user from './dailyMap/user.json'
import userEmpty from './dailyMap/user_empty.json'
import type { RushScorePeriod, RushUser } from '@/app/utils/api'
import type {
    DailyMapDayPage,
    DailyMapErrorCode,
    DailyMapLeaderboard,
    DailyMapMapDays,
    DailyMapPastDays,
    DailyMapStaffOverview,
    DailyMapToday,
    DailyMapUser,
} from '@/app/utils/dailyMapApi'

export interface DailyMapSuccessFixtures {
    admin: DailyMapStaffOverview
    adminEmpty: DailyMapStaffOverview
    day: DailyMapDayPage
    days: DailyMapPastDays
    leaderboardMonth: DailyMapLeaderboard
    leaderboardStreak: DailyMapLeaderboard
    leaderboardTotal: DailyMapLeaderboard
    mapDays: DailyMapMapDays
    mapDaysEmpty: DailyMapMapDays
    rushPeriodBonus: RushScorePeriod
    rushUserBonus: RushUser
    todayCancelled: DailyMapToday
    todayGoalReached: DailyMapToday
    todayLive: DailyMapToday
    todayLiveNotDone: DailyMapToday
    todayNoBonus: DailyMapToday
    todayNone: DailyMapToday
    todaySignedOut: DailyMapToday
    user: DailyMapUser
    userEmpty: DailyMapUser
}

export type DailyMapFixtureName = keyof DailyMapSuccessFixtures

export interface DailyMapErrorEntry {
    request: string
    sent?: { day?: string; map?: string; reason?: string; bonus_from?: string | null }
    status: number
    body: {
        success: false
        error: string
        code?: DailyMapErrorCode
    }
}

interface FixtureEntry {
    file: string
    route: string
    body: unknown
}

const TODAY_ROUTE = 'GET /v2/daily-map/today'
const DAYS_ROUTE = 'GET /v2/daily-map/days'
const LEADERBOARD_ROUTE = 'GET /v2/daily-map/leaderboards'
const USER_ROUTE = 'GET /v2/daily-map/users/:id'
const MAP_ROUTE = 'GET /v2/daily-map/maps/:map'
const STAFF_ROUTE = 'GET /admin/daily-map'

export const DAILY_MAP_FIXTURES: Record<DailyMapFixtureName, FixtureEntry> = {
    admin: { file: 'admin.json', route: STAFF_ROUTE, body: admin },
    adminEmpty: { file: 'admin_empty.json', route: STAFF_ROUTE, body: adminEmpty },
    day: { file: 'day.json', route: `${DAYS_ROUTE}/:day`, body: day },
    days: { file: 'days.json', route: DAYS_ROUTE, body: days },
    leaderboardMonth: { file: 'leaderboard_month.json', route: `${LEADERBOARD_ROUTE}/month`, body: leaderboardMonth },
    leaderboardStreak: { file: 'leaderboard_streak.json', route: `${LEADERBOARD_ROUTE}/streak`, body: leaderboardStreak },
    leaderboardTotal: { file: 'leaderboard_total.json', route: `${LEADERBOARD_ROUTE}/total`, body: leaderboardTotal },
    mapDays: { file: 'map_days.json', route: MAP_ROUTE, body: mapDays },
    mapDaysEmpty: { file: 'map_days_empty.json', route: MAP_ROUTE, body: mapDaysEmpty },
    rushPeriodBonus: { file: 'rush_period_bonus.json', route: 'GET /v2/rush/periods/:key', body: rushPeriodBonus },
    rushUserBonus: { file: 'rush_user_bonus.json', route: 'GET /v2/rush/users/:id', body: rushUserBonus },
    todayCancelled: { file: 'today_cancelled.json', route: TODAY_ROUTE, body: todayCancelled },
    todayGoalReached: { file: 'today_goal_reached.json', route: TODAY_ROUTE, body: todayGoalReached },
    todayLive: { file: 'today_live.json', route: TODAY_ROUTE, body: todayLive },
    todayLiveNotDone: { file: 'today_live_not_done.json', route: TODAY_ROUTE, body: todayLiveNotDone },
    todayNoBonus: { file: 'today_no_bonus.json', route: TODAY_ROUTE, body: todayNoBonus },
    todayNone: { file: 'today_none.json', route: TODAY_ROUTE, body: todayNone },
    todaySignedOut: { file: 'today_signed_out.json', route: TODAY_ROUTE, body: todaySignedOut },
    user: { file: 'user.json', route: USER_ROUTE, body: user },
    userEmpty: { file: 'user_empty.json', route: USER_ROUTE, body: userEmpty },
}

export const DAILY_MAP_ERROR_FIXTURES = {
    day: { file: 'day_errors.json', entries: dayErrors as DailyMapErrorEntry[] },
    leaderboard: { file: 'leaderboard_errors.json', entries: leaderboardErrors as DailyMapErrorEntry[] },
    admin: { file: 'admin_errors.json', entries: adminErrors as DailyMapErrorEntry[] },
}

export type DailyMapErrorArea = keyof typeof DAILY_MAP_ERROR_FIXTURES

function jsonResponse(body: unknown, status: number): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    })
}

export function dailyMapFixture<K extends DailyMapFixtureName>(name: K): DailyMapSuccessFixtures[K] {
    const body = DAILY_MAP_FIXTURES[name].body as { data: DailyMapSuccessFixtures[K] }
    return structuredClone(body.data)
}

export function dailyMapFixtureResponse(name: DailyMapFixtureName): Response {
    return jsonResponse(DAILY_MAP_FIXTURES[name].body, 200)
}

export function dailyMapErrors(area: DailyMapErrorArea): DailyMapErrorEntry[] {
    return structuredClone(DAILY_MAP_ERROR_FIXTURES[area].entries)
}

export function dailyMapError(code: DailyMapErrorCode): DailyMapErrorEntry {
    const areas = Object.keys(DAILY_MAP_ERROR_FIXTURES) as DailyMapErrorArea[]
    const entry = areas.flatMap(dailyMapErrors).find(candidate => candidate.body.code === code)
    if (!entry) throw new Error(`no Map of the Day error fixture for ${code}`)
    return entry
}

export function dailyMapErrorResponse(code: DailyMapErrorCode): Response {
    const { body, status } = dailyMapError(code)
    return jsonResponse(body, status)
}
