import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import adminFile from './dailyMap/admin.json'
import adminEmptyFile from './dailyMap/admin_empty.json'
import adminErrorsFile from './dailyMap/admin_errors.json'
import dayFile from './dailyMap/day.json'
import dayErrorsFile from './dailyMap/day_errors.json'
import daysFile from './dailyMap/days.json'
import leaderboardErrorsFile from './dailyMap/leaderboard_errors.json'
import leaderboardMonthFile from './dailyMap/leaderboard_month.json'
import leaderboardStreakFile from './dailyMap/leaderboard_streak.json'
import leaderboardTotalFile from './dailyMap/leaderboard_total.json'
import mapDaysFile from './dailyMap/map_days.json'
import mapDaysEmptyFile from './dailyMap/map_days_empty.json'
import rushPeriodBonusFile from './dailyMap/rush_period_bonus.json'
import rushUserBonusFile from './dailyMap/rush_user_bonus.json'
import todayCancelledFile from './dailyMap/today_cancelled.json'
import todayGoalReachedFile from './dailyMap/today_goal_reached.json'
import todayLiveFile from './dailyMap/today_live.json'
import todayLiveNotDoneFile from './dailyMap/today_live_not_done.json'
import todayNoBonusFile from './dailyMap/today_no_bonus.json'
import todayNoneFile from './dailyMap/today_none.json'
import todaySignedOutFile from './dailyMap/today_signed_out.json'
import userFile from './dailyMap/user.json'
import userEmptyFile from './dailyMap/user_empty.json'
import {
    DAILY_MAP_ERROR_FIXTURES,
    DAILY_MAP_FIXTURES,
    dailyMapError,
    dailyMapErrorResponse,
    dailyMapErrors,
    dailyMapFixture,
    dailyMapFixtureResponse,
    type DailyMapErrorEntry,
    type DailyMapFixtureName,
} from './dailyMapFixtures'
import type { Loose } from './recapFixtures'
import type { RushScorePeriod, RushUser } from '@/app/utils/api'
import {
    DAILY_MAP_BOARDS,
    DAILY_MAP_ERROR_CODES,
    type DailyMapBoardRow,
    type DailyMapDay,
    type DailyMapDayPage,
    type DailyMapExclusion,
    type DailyMapGoal,
    type DailyMapInfo,
    type DailyMapLeaderboard,
    type DailyMapMapDay,
    type DailyMapMapDays,
    type DailyMapMonth,
    type DailyMapNextDay,
    type DailyMapPastDay,
    type DailyMapPastDays,
    type DailyMapPlannedDay,
    type DailyMapPoints,
    type DailyMapPrevious,
    type DailyMapRow,
    type DailyMapSettings,
    type DailyMapStaffOverview,
    type DailyMapStaffToday,
    type DailyMapStreak,
    type DailyMapToday,
    type DailyMapUser,
    type DailyMapViewer,
} from '@/app/utils/dailyMapApi'

interface Envelope<T> {
    success: boolean
    data: Loose<T>
}

const TYPED_FILES: Record<DailyMapFixtureName, unknown> = {
    admin: adminFile satisfies Envelope<DailyMapStaffOverview>,
    adminEmpty: adminEmptyFile satisfies Envelope<DailyMapStaffOverview>,
    day: dayFile satisfies Envelope<DailyMapDayPage>,
    days: daysFile satisfies Envelope<DailyMapPastDays>,
    leaderboardMonth: leaderboardMonthFile satisfies Envelope<DailyMapLeaderboard>,
    leaderboardStreak: leaderboardStreakFile satisfies Envelope<DailyMapLeaderboard>,
    leaderboardTotal: leaderboardTotalFile satisfies Envelope<DailyMapLeaderboard>,
    mapDays: mapDaysFile satisfies Envelope<DailyMapMapDays>,
    mapDaysEmpty: mapDaysEmptyFile satisfies Envelope<DailyMapMapDays>,
    rushPeriodBonus: rushPeriodBonusFile satisfies Envelope<RushScorePeriod>,
    rushUserBonus: rushUserBonusFile satisfies Envelope<RushUser>,
    todayCancelled: todayCancelledFile satisfies Envelope<DailyMapToday>,
    todayGoalReached: todayGoalReachedFile satisfies Envelope<DailyMapToday>,
    todayLive: todayLiveFile satisfies Envelope<DailyMapToday>,
    todayLiveNotDone: todayLiveNotDoneFile satisfies Envelope<DailyMapToday>,
    todayNoBonus: todayNoBonusFile satisfies Envelope<DailyMapToday>,
    todayNone: todayNoneFile satisfies Envelope<DailyMapToday>,
    todaySignedOut: todaySignedOutFile satisfies Envelope<DailyMapToday>,
    user: userFile satisfies Envelope<DailyMapUser>,
    userEmpty: userEmptyFile satisfies Envelope<DailyMapUser>,
}

const TYPED_ERRORS = {
    day: dayErrorsFile satisfies Loose<DailyMapErrorEntry>[],
    leaderboard: leaderboardErrorsFile satisfies Loose<DailyMapErrorEntry>[],
    admin: adminErrorsFile satisfies Loose<DailyMapErrorEntry>[],
}

const FIXTURE_DIR = resolve(__dirname, 'dailyMap')

const PINNED_SHA256: Record<string, string> = {
    'admin.json': '64b60f70960b7cc09074f7a42304b4ae0096108ca89e8e1e39f43e602ddd6edc',
    'admin_empty.json': 'd8841b987846a642340839c339c65f6d623bdcd3194c268db2983d5c5927733b',
    'admin_errors.json': 'a93be84bac2de491c2d3442c196203fe4018b6a87d334437074076f8b6cfb54f',
    'day.json': '21b2fbfcb4d1dec09257fccdd543c9d2f0e5c6a7175efbdf7532838e14bac481',
    'day_errors.json': 'f15471ebd7d7ba218565b535f65527e9ac7ea2d1ac7484ed263172680684b9a3',
    'days.json': '8b9cec2023c97f965e2cb88f9fb245c9e1e6c183720f471caab8761650a2f135',
    'leaderboard_errors.json': 'a015c5c9cdfbc3a0d7b80a6becd4b9fbeffeb20d97b0d027b3bea9cd58489d06',
    'leaderboard_month.json': '57541c0c839b1125e40dbd5f34228ba14149215dab4ce287758df4b59270360a',
    'leaderboard_streak.json': '879c396d4f20bd91849e3b51e594ab886a1ed72242bebf127bdb4deee2ec7147',
    'leaderboard_total.json': '1387fa3abd9c7f4ff5370ce841a67b1e9b0b5dd22bcb41c2f7a1ffaa5a0526aa',
    'map_days.json': 'f335f2e35b0e38f21dab3af5477db904a06f6083b8a06a622a61a0633ec2bf20',
    'map_days_empty.json': 'b4654b0cab7a209a66d5238fa8ebb7fee4e8c69b2941a1d538c0a47a03d185af',
    'rush_period_bonus.json': 'bcab685ef57d7ccf40d3e817dcc7b61b696dcead03058dc2738ba83dd9d8f4a4',
    'rush_user_bonus.json': 'c7c80179534d443b596388043d1c6a2777441695eec8e6a08287b84545f0d8a4',
    'today_cancelled.json': '8a61943ca75843b8a7d986f7a1aff038e1b97335cd09c939fa41ee0e3cf804fb',
    'today_goal_reached.json': '7d572aac3b2f5eb70aac74c44f5f8e619787b18b7e56bab077039288bd54acfa',
    'today_live.json': '8af800c1b5e41d2c8a4bb1fc8227a9713443f1d2c868b199bed5d4011988ab54',
    'today_live_not_done.json': 'dd334c2dc5391b7cdc3e435106d0e0dcbf6e1d97e0b175a6541191cbf32d7d33',
    'today_no_bonus.json': 'a50fb1933a16a6d69ea1845a0e99a23abc847ee858b18fe228bc0c8c74c25a1b',
    'today_none.json': '12f74f7a6bace84b871170a6f6636f3c9762ca7da601317769e919cafadb3772',
    'today_signed_out.json': 'e72a1abd9a8d128e604289074da801c0fcc2676ac7fc4b027af4ab6b8701324b',
    'user.json': '7d9f9c178d2b16d1f04937516b8ff0dde2296847308d455131a6814d4a155d97',
    'user_empty.json': '688f0cfd7d97655e16d169af2a4cc1687a48829355659c0712a7c90729c9189e',
}

type KeyMap<T> = Record<keyof T, true>

const TODAY_KEYS = { state: true, server_now: true, next_starts_at: true, day: true, top: true, me: true, previous: true } satisfies KeyMap<DailyMapToday>
const DAY_KEYS = { day: true, state: true, starts_at: true, ends_at: true, map: true, is_new: true, hard: true, goal: true, points: true } satisfies KeyMap<DailyMapDay>
const INFO_KEYS = { name: true, difficulty: true, author: true, author_id: true, author_title: true, has_screenshot: true, world_record: true, rating: true, reviews: true } satisfies KeyMap<DailyMapInfo>
const GOAL_KEYS = { target: true, players: true, reached: true } satisfies KeyMap<DailyMapGoal>
const POINTS_KEYS = { now: true, with_goal: true } satisfies KeyMap<DailyMapPoints>
const ROW_KEYS = { place: true, user_id: true, alias: true, active_title: true, cap_id: true, cap_time_seconds: true, set_at: true, verified: true } satisfies KeyMap<DailyMapRow>
const VIEWER_KEYS = { done: true, row: true, reviewed: true, streak: true, month: true } satisfies KeyMap<DailyMapViewer>
const STREAK_KEYS = { current: true, longest: true, freezes: true } satisfies KeyMap<DailyMapStreak>
const MONTH_KEYS = { key: true, done: true, bonus: true } satisfies KeyMap<DailyMapMonth>
const PREVIOUS_KEYS = { day: true, top: true } satisfies KeyMap<DailyMapPrevious>
const PAST_DAYS_KEYS = { total: true, rows: true } satisfies KeyMap<DailyMapPastDays>
const PAST_DAY_KEYS = { day: true, winner: true, me: true } satisfies KeyMap<DailyMapPastDay>
const DAY_PAGE_KEYS = { day: true, total: true, rows: true, me: true } satisfies KeyMap<DailyMapDayPage>
const LEADERBOARD_KEYS = { board: true, month: true, total: true, rows: true, me: true } satisfies KeyMap<DailyMapLeaderboard>
const BOARD_ROW_KEYS = { place: true, user_id: true, alias: true, active_title: true, value: true, longest: true, wins: true } satisfies KeyMap<DailyMapBoardRow>
const USER_KEYS = { user_id: true, streak: true, done_total: true, month: true, wins: true, authored_days: true } satisfies KeyMap<DailyMapUser>
const MAP_DAYS_KEYS = { map: true, days: true } satisfies KeyMap<DailyMapMapDays>
const MAP_DAY_KEYS = { day: true, players: true, goal_reached: true, winner: true } satisfies KeyMap<DailyMapMapDay>
const STAFF_KEYS = { today: true, next: true, planned: true, plannable: true, exclusions: true, settings: true } satisfies KeyMap<DailyMapStaffOverview>
const STAFF_TODAY_KEYS = { day: true, source: true, cancel_reason: true } satisfies KeyMap<DailyMapStaffToday>
const NEXT_KEYS = { day: true, starts_at: true, source: true, map: true } satisfies KeyMap<DailyMapNextDay>
const PLANNED_KEYS = { day: true, starts_at: true, source: true, map: true, planned_by: true } satisfies KeyMap<DailyMapPlannedDay>
const EXCLUSION_KEYS = { map: true, reason: true, excluded_by: true, excluded_at: true } satisfies KeyMap<DailyMapExclusion>
const SETTINGS_KEYS = { goal_players: true, goal_players_hard: true, bonus_from: true } satisfies KeyMap<DailyMapSettings>

const ALL_NAMES = Object.keys(DAILY_MAP_FIXTURES) as DailyMapFixtureName[]
const TODAYS = ['todayLive', 'todayLiveNotDone', 'todaySignedOut', 'todayGoalReached', 'todayNoBonus', 'todayCancelled', 'todayNone'] as const
const BOARDS = ['leaderboardStreak', 'leaderboardMonth', 'leaderboardTotal'] as const
const ERROR_AREAS = ['day', 'leaderboard', 'admin'] as const

function expectKeys(value: object, keys: object) {
    expect(Object.keys(value).sort()).toEqual(Object.keys(keys).sort())
}

function expectEach(values: readonly object[], keys: object) {
    expect(values.length).toBeGreaterThan(0)
    for (const value of values) expectKeys(value, keys)
}

function expectDays(days: readonly DailyMapDay[]) {
    expectEach(days, DAY_KEYS)
    expectEach(days.map(day => day.map), INFO_KEYS)
    expectEach(days.map(day => day.goal), GOAL_KEYS)
    expectEach(days.flatMap(day => day.points ?? []), POINTS_KEYS)
}

function texts(value: unknown): string[] {
    if (typeof value === 'string') return [value]
    if (value && typeof value === 'object') return Object.values(value).flatMap(texts)
    return []
}

describe('Map of the Day fixtures', () => {
    it('list every file once, and every file is pinned', () => {
        const onDisk = readdirSync(FIXTURE_DIR).filter(file => file.endsWith('.json')).sort()
        const registered = [...Object.values(DAILY_MAP_FIXTURES), ...Object.values(DAILY_MAP_ERROR_FIXTURES)].map(entry => entry.file)

        expect(registered.sort()).toEqual(onDisk)
        expect(Object.keys(PINNED_SHA256).sort()).toEqual(onDisk)
    })

    it.each(Object.entries(PINNED_SHA256))('%s is unchanged', (file, hash) => {
        expect(createHash('sha256').update(readFileSync(resolve(FIXTURE_DIR, file))).digest('hex')).toBe(hash)
    })

    it.each(ALL_NAMES)('%s is a success envelope the getter and the response both serve', async name => {
        const body = JSON.parse(readFileSync(resolve(FIXTURE_DIR, DAILY_MAP_FIXTURES[name].file), 'utf8')) as { success: boolean; data: unknown }
        const response = dailyMapFixtureResponse(name)

        expect(Object.keys(body).sort()).toEqual(['data', 'success'])
        expect(body.success).toBe(true)
        expect(dailyMapFixture(name)).toEqual(body.data)
        expect(DAILY_MAP_FIXTURES[name].body).toEqual(TYPED_FILES[name])
        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual(body)
    })

    it('hand out copies, so a test cannot change the fixture for the next one', () => {
        dailyMapFixture('todayLive').top.length = 0
        dailyMapErrors('day')[0].status = 500

        expect(dailyMapFixture('todayLive').top).toHaveLength(3)
        expect(dailyMapErrors('day')[0].status).toBe(404)
    })

    it('hold every error code', async () => {
        const errors = ERROR_AREAS.flatMap(dailyMapErrors)

        for (const area of ERROR_AREAS) expect(dailyMapErrors(area)).toEqual(TYPED_ERRORS[area])
        expect([...new Set(errors.flatMap(entry => entry.body.code ?? []))].sort()).toEqual([...DAILY_MAP_ERROR_CODES].sort())
        for (const code of DAILY_MAP_ERROR_CODES) expect(dailyMapError(code).body.code).toBe(code)
        const response = dailyMapErrorResponse('daily_map_day_changed')
        expect(response.status).toBe(409)
        await expect(response.json()).resolves.toMatchObject({ success: false, code: 'daily_map_day_changed' })
    })
})

describe('Map of the Day contract keys', () => {
    it('match for today', () => {
        const todays = TODAYS.map(dailyMapFixture)
        const viewers = todays.flatMap(today => today.me ?? [])
        const previous = todays.flatMap(today => today.previous ?? [])

        expectEach(todays, TODAY_KEYS)
        expectDays([...todays.flatMap(today => today.day ?? []), ...previous.map(entry => entry.day)])
        expectEach([...todays, ...previous].flatMap(entry => entry.top), ROW_KEYS)
        expectEach(viewers, VIEWER_KEYS)
        expectEach(viewers.flatMap(me => me.row ?? []), ROW_KEYS)
        expectEach(viewers.map(me => me.streak), STREAK_KEYS)
        expectEach(viewers.map(me => me.month), MONTH_KEYS)
        expectEach(previous, PREVIOUS_KEYS)
    })

    it('match for the past days and one day', () => {
        const days = dailyMapFixture('days')
        const page = dailyMapFixture('day')

        expectKeys(days, PAST_DAYS_KEYS)
        expectEach(days.rows, PAST_DAY_KEYS)
        expectDays([...days.rows.map(row => row.day), page.day])
        expectEach(days.rows.flatMap(row => row.winner ?? []), ROW_KEYS)
        expectEach(days.rows.map(row => row.me!), { done: true, place: true })
        expectKeys(page, DAY_PAGE_KEYS)
        expectEach([...page.rows, page.me!], ROW_KEYS)
    })

    it('match for the leaderboards', () => {
        const boards = BOARDS.map(dailyMapFixture)

        expectEach(boards, LEADERBOARD_KEYS)
        expectEach(boards.flatMap(board => [...board.rows, ...(board.me ? [board.me] : [])]), BOARD_ROW_KEYS)
        expect(boards.map(board => board.board).sort()).toEqual([...DAILY_MAP_BOARDS].sort())
    })

    it('match for a player and a map', () => {
        const users = (['user', 'userEmpty'] as const).map(dailyMapFixture)
        const maps = (['mapDays', 'mapDaysEmpty'] as const).map(dailyMapFixture)

        expectEach(users, USER_KEYS)
        expectEach(users.map(user => user.streak), STREAK_KEYS)
        expectEach(users.map(user => user.month), MONTH_KEYS)
        expectEach(maps, MAP_DAYS_KEYS)
        expectEach(maps.flatMap(map => map.days), MAP_DAY_KEYS)
        expectEach(maps.flatMap(map => map.days.flatMap(day => day.winner ?? [])), ROW_KEYS)
    })

    it('match for the staff overview', () => {
        const staff = dailyMapFixture('admin')

        expectEach([staff, dailyMapFixture('adminEmpty')], STAFF_KEYS)
        expectKeys(staff.today!, STAFF_TODAY_KEYS)
        expectDays([staff.today!.day])
        expectKeys(staff.next!, NEXT_KEYS)
        expectEach(staff.planned, PLANNED_KEYS)
        expectEach([staff.next!, ...staff.planned].map(day => day.map), INFO_KEYS)
        expectKeys(staff.plannable, { from: true, to: true })
        expectEach(staff.exclusions, EXCLUSION_KEYS)
        expectKeys(staff.settings, SETTINGS_KEYS)
    })
})

describe('Map of the Day fixture cases', () => {
    it('cover every state of today', () => {
        expect(TODAYS.map(name => dailyMapFixture(name)).map(({ state, day, me }) => [state, me?.done, day?.goal.reached, day?.hard, day?.points])).toEqual([
            ['live', true, false, false, { now: 5, with_goal: 10 }],
            ['live', false, false, false, { now: 5, with_goal: 10 }],
            ['live', undefined, false, false, { now: 5, with_goal: 10 }],
            ['live', true, true, true, { now: 10, with_goal: 10 }],
            ['live', true, false, false, null],
            ['cancelled', true, false, false, { now: 5, with_goal: 10 }],
            ['none', false, undefined, undefined, undefined],
        ])
    })

    it('have a cancelled day, a new-map day and a day without a winner in the past', () => {
        const { rows } = dailyMapFixture('days')

        expect(rows.some(({ day }) => day.is_new)).toBe(true)
        expect(rows.filter(row => !row.winner).map(({ day }) => [day.state, day.goal.players])).toEqual([['cancelled', 2], ['finished', 0]])
    })

    it('share a place on every board and leave a gap after it', () => {
        expect(BOARDS.map(name => dailyMapFixture(name).rows.map(row => row.place))).toEqual([
            [1, 2, 3, 3, 3, 6, 7, 8],
            [1, 1, 3, 4, 5, 6],
            [1, 2, 3, 3, 5, 6],
        ])
    })

    it('have a rush month whose order the bonus changes', () => {
        const { rows } = dailyMapFixture('rushPeriodBonus')
        const month = dailyMapFixture('rushUserBonus').month

        expect(rows.slice(0, 2).map(row => [row.alias, row.score, row.bonus])).toEqual([['Bravo', 1603.1, 100], ['Alpha', 1575.3, 0]])
        expect(rows.at(-1)).toMatchObject({ maps_counted: 0, score: 15, bonus: 15 })
        expect(month).toMatchObject({ rank: 1, score: 1603.1, bonus: 100 })
    })

    it('name the upcoming map to staff only', () => {
        const secret = dailyMapFixture('admin').next!.map.name
        const naming = ALL_NAMES.filter(name => texts(DAILY_MAP_FIXTURES[name].body).some(text => text.includes(secret)))

        expect(naming).toEqual(['admin'])
    })

    it('name only made-up players and maps', () => {
        const values = ALL_NAMES.flatMap(name => texts(DAILY_MAP_FIXTURES[name].body))

        for (const value of values.filter(text => /^\d+$/.test(text))) expect(value).toMatch(/^\d{3,4}$/)
        for (const value of values.filter(text => text.startsWith('CTF-'))) expect(value).toMatch(/^CTF-BT-(Example|\(TST\)Tester)/)
    })
})
