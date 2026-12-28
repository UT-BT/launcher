import { afterEach, describe, expect, it, vi } from 'vitest'
import {
    API_BASE_URL,
    ApiError,
    banUser,
    fetchCapDetail,
    fetchPlayers,
    fetchRushMapPoints,
    fetchRushPeriod,
    fetchRushRatings,
    fetchRushUser,
    fetchRushUserHistory,
    fetchRushUserMaps,
    fetchRushWinners,
    fetchUserSummary,
    updateBanCategory,
} from './api'
import {
    rushPeriodErrorResponse,
    rushRatingFixture,
    rushRatingFixtureResponse,
    type RushRatingFixtureName,
} from './fixtures/rushRatingFixtures'
import { runCompareFixture } from './fixtures/runCompareFixtures'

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

afterEach(() => {
    vi.unstubAllGlobals()
})

interface ReadCase {
    name: string
    fixture: RushRatingFixtureName
    read: (token: string, signal?: AbortSignal) => Promise<unknown>
    path: string
}

const READS: ReadCase[] = [
    { name: 'the ranking', fixture: 'ratings', read: (token, signal) => fetchRushRatings(token, {}, signal), path: '/v2/rush/ratings' },
    {
        name: 'a page of the ranking with a search',
        fixture: 'ratingsSignedIn',
        read: token => fetchRushRatings(token, { limit: 25, offset: 50, search: 'a&b #1' }),
        path: '/v2/rush/ratings?limit=25&offset=50&search=a%26b+%231',
    },
    { name: 'the ranking before it was first calculated', fixture: 'ratingsEmpty', read: token => fetchRushRatings(token), path: '/v2/rush/ratings' },
    {
        name: 'the score race of a month',
        fixture: 'periodMonthOpen',
        read: (token, signal) => fetchRushPeriod(token, '2027-01', {}, signal),
        path: '/v2/rush/periods/2027-01',
    },
    {
        name: 'the rising race of the current month',
        fixture: 'periodMonthRising',
        read: token => fetchRushPeriod(token, 'current-month', { race: 'rising', limit: 10, offset: 0 }),
        path: '/v2/rush/periods/current-month?race=rising&limit=10&offset=0',
    },
    {
        name: 'a year',
        fixture: 'periodYearOpen',
        read: token => fetchRushPeriod(token, '2027', { race: 'score', search: 'alpha' }),
        path: '/v2/rush/periods/2027?race=score&search=alpha',
    },
    { name: 'the winners', fixture: 'winners', read: (token, signal) => fetchRushWinners(token, {}, signal), path: '/v2/rush/winners' },
    {
        name: 'a page of winners',
        fixture: 'winnersProvisional',
        read: token => fetchRushWinners(token, { limit: 12, offset: 24 }),
        path: '/v2/rush/winners?limit=12&offset=24',
    },
    { name: 'a player', fixture: 'user', read: (token, signal) => fetchRushUser(token, '101', signal), path: '/v2/rush/users/101' },
    { name: 'a player without a rating', fixture: 'userUnranked', read: token => fetchRushUser(token, 199), path: '/v2/rush/users/199' },
    { name: 'the maps that count', fixture: 'userMaps', read: (token, signal) => fetchRushUserMaps(token, '101', signal), path: '/v2/rush/users/101/maps' },
    {
        name: 'the rating history',
        fixture: 'userHistory',
        read: (token, signal) => fetchRushUserHistory(token, '101', signal),
        path: '/v2/rush/users/101/history',
    },
    {
        name: 'the points of a map',
        fixture: 'mapPoints',
        read: (token, signal) => fetchRushMapPoints(token, "CTF-BT-(TST)Tester's [v2]/#1", signal),
        path: "/v2/rush/maps/CTF-BT-(TST)Tester's%20%5Bv2%5D%2F%231",
    },
    { name: 'a map without points', fixture: 'mapPointsEmpty', read: token => fetchRushMapPoints(token, 'CTF-BT-ExampleTeam'), path: '/v2/rush/maps/CTF-BT-ExampleTeam' },
]

const NO_STATS = { rank_change: null, firsts: null, podiums: null }

describe('rush reads', () => {
    it.each(READS)('reads $name', async ({ fixture, read, path }) => {
        const fetchMock = stubFetch(rushRatingFixtureResponse(fixture))

        const data = await read('player-token')

        const { url, init } = sentRequest(fetchMock)
        expect(url).toBe(`${API_BASE_URL}${path}`)
        expect(init.method).toBe('GET')
        expect(init.body).toBeUndefined()
        expect(init.headers).toMatchObject({ Authorization: 'Bearer player-token' })
        expect(rushRatingFixture(fixture)).toMatchObject(data as object)
    })

    it.each(READS)('sends no token for $name when signed out', async ({ fixture, read }) => {
        const fetchMock = stubFetch(rushRatingFixtureResponse(fixture))

        await read('')

        expect(sentRequest(fetchMock).init.headers).not.toHaveProperty('Authorization')
    })

    it.each(READS.filter(({ read }) => read.length === 2))('stops $name when it is aborted', async ({ read }) => {
        vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => {
            init.signal?.throwIfAborted()
            return Promise.resolve(okJson({}))
        }))

        await expect(read('t', AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' })
    })

    it('reads empty strings and empty objects as missing values', async () => {
        const blank = { user_id: 101, alias: 'Alpha', active_title: {} }
        stubFetch(okJson({ calculated_at: '', total: '', rows: [{ ...blank, rank: '1', rating: '', maps_counted: 3 }], me: {} }))
        const ratings = await fetchRushRatings('t')
        stubFetch(okJson({ user_id: 101, rating: '', rank: '', maps_counted: '', calculated_at: '', month: {}, year: {} }))
        const user = await fetchRushUser('t', '101')
        stubFetch(okJson({ total: '', periods: [{ key: '2027-01', kind: 'month', winners: [{ ...blank, kind: 'rising', value: 5, maps_counted: '' }] }] }))
        const winners = await fetchRushWinners('t')

        expect(ratings).toEqual({
            calculated_at: null,
            total: 0,
            rows: [{ user_id: '101', alias: 'Alpha', active_title: null, rank: 1, rating: 0, maps_counted: 3, ...NO_STATS, to_next: null }],
            me: null,
        })
        expect(user).toEqual({
            user_id: '101',
            rating: 0,
            rank: null,
            maps_counted: 0,
            calculated_at: null,
            month: { key: '', score: 0, rank: null, maps_counted: 0, gained: 0, rising_rank: null },
            year: { key: '', score: 0, rank: null, maps_counted: 0 },
            trophies: [],
            held_titles: [],
        })
        expect(winners).toMatchObject({ holders: [], provisional: [], total: 0 })
        expect(winners.periods[0].winners[0]).toEqual({ user_id: '101', alias: 'Alpha', active_title: null, kind: 'rising', value: 5, maps_counted: null })
    })

    it('keeps the code of a period that does not exist and of a race a year does not have', async () => {
        stubFetch(rushPeriodErrorResponse('rush_period_not_found'))
        const missing = await fetchRushPeriod('t', '2026-12').catch((error: unknown) => error)
        stubFetch(rushPeriodErrorResponse('rush_race_not_available'))
        const race = await fetchRushPeriod('t', '2027', { race: 'rising' }).catch((error: unknown) => error)

        expect(missing).toBeInstanceOf(ApiError)
        expect(missing).toMatchObject({ status: 404, reason: 'rush_period_not_found' })
        expect(race).toMatchObject({ status: 400, reason: 'rush_race_not_available' })
    })
})

describe('ban category', () => {
    const DEFAULT_TARGETS = { ban_user: true, ban_hwid: true, ban_ip: true }

    it('sends the category with a ban', async () => {
        const fetchMock = stubFetch(okJson({ ok: true, targets: ['user'] }))

        await banUser('staff-token', '101', { lengthMinutes: 60, reason: 'Speed', category: 'cheating' })

        const { url, init } = sentRequest(fetchMock)
        expect(url).toBe(`${API_BASE_URL}/admin/users/101/ban`)
        expect(init.method).toBe('POST')
        expect(init.headers).toMatchObject({ Authorization: 'Bearer staff-token' })
        expect(JSON.parse(String(init.body))).toEqual({ length_minutes: 60, reason: 'Speed', category: 'cheating', ...DEFAULT_TARGETS })
    })

    it('leaves the category out when none was chosen', async () => {
        const fetchMock = stubFetch(okJson({ ok: true, targets: ['user'] }))

        await banUser('staff-token', '101', { lengthMinutes: 60, reason: 'Speed' })

        expect(JSON.parse(String(sentRequest(fetchMock).init.body))).toEqual({ length_minutes: 60, reason: 'Speed', ...DEFAULT_TARGETS })
    })

    it('changes the category of a ban, whatever the answer carries', async () => {
        const fetchMock = stubFetch(new Response('{"success":true}', { status: 200 }))

        await expect(updateBanCategory('staff-token', 'ban/1', 'other')).resolves.toBeUndefined()

        const { url, init } = sentRequest(fetchMock)
        expect(url).toBe(`${API_BASE_URL}/admin/bans/ban%2F1`)
        expect(init.method).toBe('PATCH')
        expect(init.headers).toMatchObject({ Authorization: 'Bearer staff-token', 'Content-Type': 'application/json' })
        expect(JSON.parse(String(init.body))).toEqual({ category: 'other' })
    })

    it('fails with the reason the server gave', async () => {
        stubFetch(new Response(JSON.stringify({ success: false, error: 'Not allowed.' }), { status: 403 }))

        await expect(updateBanCategory('t', '1', 'cheating')).rejects.toMatchObject({ status: 403, message: 'Not allowed.' })
    })
})

describe('rush fields in the existing reads', () => {
    const SUMMARY = { profile: { id: '101' }, medals: {}, counts: {}, capItAll: null, recentCaps: [], recentWrs: [] }

    async function summaryRush(rush: unknown) {
        stubFetch(okJson({ ...SUMMARY, rush }))
        return (await fetchUserSummary('t', '101')).rush
    }

    it('reads the rush block of a summary', async () => {
        const full = {
            rating: 19324.3, rank: 1, maps_counted: 250, rank_change: -2, firsts: 214, podiums: 410,
        }
        const nothing = { ...NO_STATS, rating: 0, rank: null, maps_counted: 0 }

        await expect(summaryRush(full)).resolves.toEqual(full)
        await expect(summaryRush({ rating: 0, rank: null, maps_counted: 0 })).resolves.toEqual(nothing)
        await expect(summaryRush({ rating: '', rank: '', maps_counted: '', rank_change: '' })).resolves.toEqual(nothing)
    })

    it('reads a summary without a rush block', async () => {
        await expect(summaryRush(undefined)).resolves.toBeNull()
        await expect(summaryRush({})).resolves.toBeNull()
    })

    it('sorts the players by rush rank and keeps an unranked player unranked', async () => {
        const row = { id: 101, alias: 'Alpha', active_title: null, rank: 3, points: 5 }
        const fetchMock = stubFetch(okJson([{ ...row, rush_rank: 1, rush_rating: 19324.3 }, { ...row, id: 199, rush_rank: null, rush_rating: 0 }, { ...row, id: 200 }]))

        const players = await fetchPlayers('t', { sort: 'rush_rank', order: 'asc' })

        expect(sentRequest(fetchMock).url).toBe(`${API_BASE_URL}/v2/players/?sort=rush_rank&order=asc`)
        expect(players.map(player => [player.id, player.rush_rank, player.rush_rating])).toEqual([
            ['101', 1, 19324.3],
            ['199', null, 0],
            ['200', undefined, undefined],
        ])
    })

    it('reads the rush block of a cap that counts, and null for any other cap', async () => {
        const detail = runCompareFixture('capDetailCandidates')
        const rush = { place: 2, players: 20, place_points: 63.1 }

        stubFetch(okJson({ ...detail, rush }))
        expect((await fetchCapDetail('t', detail.cap.id))?.rush).toEqual(rush)
        stubFetch(okJson({ ...detail, rush: null }))
        expect((await fetchCapDetail('t', detail.cap.id))?.rush).toBeNull()
        stubFetch(okJson(detail))
        expect((await fetchCapDetail('t', detail.cap.id))?.rush).toBeNull()
    })
})
