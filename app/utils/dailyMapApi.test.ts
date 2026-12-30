import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL, ApiError, fetchRushPeriod, fetchRushUser } from './api'
import {
    cancelDailyMap,
    excludeFromDailyMap,
    fetchDailyMapDay,
    fetchDailyMapDays,
    fetchDailyMapLeaderboard,
    fetchDailyMapMapDays,
    fetchDailyMapStaffOverview,
    fetchDailyMapToday,
    fetchDailyMapUser,
    liftDailyMapExclusion,
    planDailyMap,
    skipDailyMap,
    unplanDailyMap,
    updateDailyMapSettings,
} from './dailyMapApi'
import {
    dailyMapErrorResponse,
    dailyMapErrors,
    dailyMapFixture,
    dailyMapFixtureResponse,
    type DailyMapFixtureName,
} from './fixtures/dailyMapFixtures'

function stubFetch(response: Response) {
    const fetchMock = vi.fn().mockResolvedValue(response)
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
}

function sentRequest(fetchMock: ReturnType<typeof vi.fn>): { url: string; init: RequestInit } {
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    return { url, init }
}

function okJson(data: unknown): Response {
    return new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

const CONTRACT_TITLE_ONLY_KEYS = ['id', 'color']
const TITLE_FIELDS = ['active_title', 'author_title']

function withoutTitleExtras(value: unknown, key = ''): unknown {
    if (Array.isArray(value)) return value.map(item => withoutTitleExtras(item))
    if (!value || typeof value !== 'object') return value
    return Object.fromEntries(Object.entries(value)
        .filter(([name]) => !TITLE_FIELDS.includes(key) || !CONTRACT_TITLE_ONLY_KEYS.includes(name))
        .map(([name, item]) => [name, withoutTitleExtras(item, name)]))
}

afterEach(() => {
    vi.unstubAllGlobals()
})

interface ReadCase {
    name: string
    fixture: DailyMapFixtureName
    read: (token: string, signal?: AbortSignal) => Promise<unknown>
    path: string
}

const TODAYS = ['todayLive', 'todayLiveNotDone', 'todaySignedOut', 'todayGoalReached', 'todayNoBonus', 'todayCancelled', 'todayNone'] as const

const READS: ReadCase[] = [
    ...TODAYS.map(fixture => ({ name: fixture, fixture, read: fetchDailyMapToday, path: '/v2/daily-map/today' })),
    { name: 'the past days', fixture: 'days', read: (token, signal) => fetchDailyMapDays(token, {}, signal), path: '/v2/daily-map/days' },
    {
        name: 'a page of past days',
        fixture: 'days',
        read: (token, signal) => fetchDailyMapDays(token, { limit: 20, offset: 0 }, signal),
        path: '/v2/daily-map/days?limit=20&offset=0',
    },
    {
        name: 'one day with a search',
        fixture: 'day',
        read: (token, signal) => fetchDailyMapDay(token, '2027-02-01', { limit: 50, offset: 50, search: 'a&b #1' }, signal),
        path: '/v2/daily-map/days/2027-02-01?limit=50&offset=50&search=a%26b+%231',
    },
    {
        name: 'the streaks',
        fixture: 'leaderboardStreak',
        read: (token, signal) => fetchDailyMapLeaderboard(token, 'streak', {}, signal),
        path: '/v2/daily-map/leaderboards/streak',
    },
    {
        name: 'a month',
        fixture: 'leaderboardMonth',
        read: (token, signal) => fetchDailyMapLeaderboard(token, 'month', { month: '2027-01', limit: 25, offset: 0, search: 'alpha' }, signal),
        path: '/v2/daily-map/leaderboards/month?month=2027-01&limit=25&offset=0&search=alpha',
    },
    {
        name: 'the all-time board',
        fixture: 'leaderboardTotal',
        read: (token, signal) => fetchDailyMapLeaderboard(token, 'total', {}, signal),
        path: '/v2/daily-map/leaderboards/total',
    },
    { name: 'a player', fixture: 'user', read: (token, signal) => fetchDailyMapUser(token, '101', signal), path: '/v2/daily-map/users/101' },
    { name: 'a player without a day', fixture: 'userEmpty', read: (token, signal) => fetchDailyMapUser(token, 199, signal), path: '/v2/daily-map/users/199' },
    {
        name: 'the days of a map',
        fixture: 'mapDays',
        read: (token, signal) => fetchDailyMapMapDays(token, "CTF-BT-(TST)Tester's+[v2]/#1", signal),
        path: "/v2/daily-map/maps/CTF-BT-(TST)Tester's%2B%5Bv2%5D%2F%231",
    },
    {
        name: 'a map without a day',
        fixture: 'mapDaysEmpty',
        read: (token, signal) => fetchDailyMapMapDays(token, 'CTF-BT-ExampleSix', signal),
        path: '/v2/daily-map/maps/CTF-BT-ExampleSix',
    },
    { name: 'the staff overview', fixture: 'admin', read: fetchDailyMapStaffOverview, path: '/admin/daily-map' },
    { name: 'the staff overview before the first day', fixture: 'adminEmpty', read: fetchDailyMapStaffOverview, path: '/admin/daily-map' },
]

describe('Map of the Day reads', () => {
    it.each(READS)('read $name', async ({ fixture, read, path }) => {
        const fetchMock = stubFetch(dailyMapFixtureResponse(fixture))

        const data = await read('player-token')

        const { url, init } = sentRequest(fetchMock)
        expect(url).toBe(`${API_BASE_URL}${path}`)
        expect(init.method).toBe('GET')
        expect(init.body).toBeUndefined()
        expect(init.headers).toMatchObject({ Authorization: 'Bearer player-token' })
        expect(data).toEqual(withoutTitleExtras(dailyMapFixture(fixture)))
    })

    it.each(READS)('send no token for $name when signed out', async ({ fixture, read }) => {
        const fetchMock = stubFetch(dailyMapFixtureResponse(fixture))

        await read('')

        expect(sentRequest(fetchMock).init.headers).not.toHaveProperty('Authorization')
    })

    it.each(READS)('stop $name when it is aborted', async ({ read }) => {
        vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => {
            init.signal?.throwIfAborted()
            return Promise.resolve(okJson({}))
        }))

        await expect(read('t', AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' })
    })

    it('read empty strings and empty objects as missing values', async () => {
        const day = { day: '2027-02-02', state: 'live', map: { name: 'CTF-BT-Example', author_id: 201, rating: '', world_record: '' }, points: {} }
        stubFetch(okJson({ state: 'live', day, top: [{ place: '1', user_id: 101, alias: null, active_title: {}, cap_id: 7 }], me: {}, previous: {} }))

        const today = await fetchDailyMapToday('t')

        expect(today).toMatchObject({ me: null, previous: null })
        expect(today.day).toMatchObject({ points: null, map: { author_id: '201', author_title: null, rating: null, world_record: null } })
        expect(today.top[0]).toMatchObject({ place: 1, user_id: '101', alias: null, active_title: null, cap_id: '7' })
    })
})

interface WriteCase {
    name: string
    write: (token: string) => Promise<unknown>
    method: string
    path: string
    body: unknown
}

const WRITES: WriteCase[] = [
    {
        name: 'force a map',
        write: token => planDailyMap(token, '2027-02-10', "CTF-BT-(TST)Tester's+[v2]"),
        method: 'PUT',
        path: '/plan',
        body: { day: '2027-02-10', map: "CTF-BT-(TST)Tester's+[v2]" },
    },
    { name: 'take a forced map back', write: token => unplanDailyMap(token, '2027-02-10'), method: 'DELETE', path: '/plan', body: { day: '2027-02-10' } },
    { name: 'skip the next map', write: token => skipDailyMap(token, '2027-02-03'), method: 'POST', path: '/skip', body: { day: '2027-02-03' } },
    {
        name: 'cancel the running day',
        write: token => cancelDailyMap(token, '2027-02-02', 'Flag is missing'),
        method: 'POST',
        path: '/cancel',
        body: { day: '2027-02-02', reason: 'Flag is missing' },
    },
    {
        name: 'exclude a map',
        write: token => excludeFromDailyMap(token, 'CTF-BT-ExampleBroken', 'Flag is missing'),
        method: 'POST',
        path: '/exclusions',
        body: { map: 'CTF-BT-ExampleBroken', reason: 'Flag is missing' },
    },
    {
        name: 'lift an exclusion',
        write: token => liftDailyMapExclusion(token, 'CTF-BT-ExampleBroken'),
        method: 'DELETE',
        path: '/exclusions',
        body: { map: 'CTF-BT-ExampleBroken' },
    },
    { name: 'change one setting', write: token => updateDailyMapSettings(token, { goal_players: 12 }), method: 'PATCH', path: '/settings', body: { goal_players: 12 } },
    { name: 'clear the bonus month', write: token => updateDailyMapSettings(token, { bonus_from: null }), method: 'PATCH', path: '/settings', body: { bonus_from: null } },
]

describe('Map of the Day staff writes', () => {
    it.each(WRITES)('$name and read the new overview', async ({ write, method, path, body }) => {
        const fetchMock = stubFetch(dailyMapFixtureResponse('admin'))

        const overview = await write('staff-token')

        const { url, init } = sentRequest(fetchMock)
        expect(url).toBe(`${API_BASE_URL}/admin/daily-map${path}`)
        expect(init.method).toBe(method)
        expect(init.headers).toMatchObject({ Authorization: 'Bearer staff-token', 'Content-Type': 'application/json' })
        expect(JSON.parse(String(init.body))).toEqual(body)
        expect(overview).toEqual(withoutTitleExtras(dailyMapFixture('admin')))
    })

    it.each(dailyMapErrors('admin'))('fail with status $status and the message for $request', async ({ status, body }) => {
        stubFetch(new Response(JSON.stringify(body), { status }))

        const error = await planDailyMap('t', '2027-02-10', 'CTF-BT-Example').catch((caught: unknown) => caught)

        expect(error).toBeInstanceOf(ApiError)
        expect(error).toMatchObject({ status, reason: body.code, message: body.error })
    })
})

describe('Map of the Day errors', () => {
    it('keep the code of a day, a board and a month that do not exist', async () => {
        stubFetch(dailyMapErrorResponse('daily_map_day_not_found'))
        const day = await fetchDailyMapDay('t', '2099-01-01').catch((caught: unknown) => caught)
        stubFetch(dailyMapErrorResponse('daily_map_board_not_found'))
        const board = await fetchDailyMapLeaderboard('t', 'total').catch((caught: unknown) => caught)
        stubFetch(dailyMapErrorResponse('daily_map_month_invalid'))
        const month = await fetchDailyMapLeaderboard('t', 'month', { month: '2027-13' }).catch((caught: unknown) => caught)

        for (const error of [day, board, month]) expect(error).toBeInstanceOf(ApiError)
        expect(day).toMatchObject({ status: 404, reason: 'daily_map_day_not_found' })
        expect(board).toMatchObject({ status: 404, reason: 'daily_map_board_not_found' })
        expect(month).toMatchObject({ status: 400, reason: 'daily_map_month_invalid' })
    })
})

describe('the Map of the Day bonus in the rush reads', () => {
    it('is read where the answer has it', async () => {
        stubFetch(dailyMapFixtureResponse('rushPeriodBonus'))
        const period = await fetchRushPeriod('t', '2027-02')
        stubFetch(dailyMapFixtureResponse('rushUserBonus'))
        const user = await fetchRushUser('t', '102')

        expect(period).toEqual(withoutTitleExtras(dailyMapFixture('rushPeriodBonus')))
        expect(period.rows.map(row => row.bonus)).toEqual([100, 0, 85, 35, 60, 15])
        expect(user).toEqual(dailyMapFixture('rushUserBonus'))
        expect(user.month.bonus).toBe(100)
    })

    it('stays away where the answer has none', async () => {
        const { bonus: _rowBonus, ...row } = dailyMapFixture('rushPeriodBonus').rows[0]
        const { bonus: _monthBonus, ...month } = dailyMapFixture('rushUserBonus').month
        stubFetch(okJson({ ...dailyMapFixture('rushPeriodBonus'), rows: [row], me: null }))
        const period = await fetchRushPeriod('t', '2027-02')
        stubFetch(okJson({ ...dailyMapFixture('rushUserBonus'), month }))
        const user = await fetchRushUser('t', '102')

        expect(period.rows[0]).not.toHaveProperty('bonus')
        expect(user.month).not.toHaveProperty('bonus')
    })
})
