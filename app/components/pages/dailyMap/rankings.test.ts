import { afterEach, describe, expect, it, vi } from 'vitest'
import { dailyMapErrorResponse, dailyMapFixture, dailyMapFixtureResponse } from '@/app/utils/fixtures/dailyMapFixtures'
import { fetchBoardRanking, fetchDayRanking, fetchPastDays, isMissingPlace } from './rankings'

const PAGE = { limit: 25, offset: 50, search: 'alp' }

function answerWith(response: Response) {
    const fetched = vi.fn<typeof fetch>(async () => response)
    vi.stubGlobal('fetch', fetched)
    return () => new URL(String(fetched.mock.calls[0][0]))
}

afterEach(() => { vi.unstubAllGlobals() })

describe('the lists of the page', () => {
    it('reads a page of a day, ranked by place, with the day itself', async () => {
        const asked = answerWith(dailyMapFixtureResponse('day'))
        const { rows, me, total, about } = await fetchDayRanking('2027-02-01')('', PAGE)

        expect(asked().pathname + asked().search).toBe('/v2/daily-map/days/2027-02-01?limit=25&offset=50&search=alp')
        expect(rows.map(row => row.rank)).toEqual(dailyMapFixture('day').rows.map(row => row.place))
        expect(me).toMatchObject({ rank: 4, alias: 'Alpha' })
        expect([total, about?.day]).toEqual([14, '2027-02-01'])
    })

    it('keeps the shared places of a leaderboard and the month it answers for', async () => {
        const asked = answerWith(dailyMapFixtureResponse('leaderboardMonth'))
        const { rows, about } = await fetchBoardRanking('month', undefined)('', PAGE)

        expect(asked().pathname + asked().search).toBe('/v2/daily-map/leaderboards/month?limit=25&offset=50&search=alp')
        expect(rows.map(row => row.rank)).toEqual([1, 1, 3, 4, 5, 6])
        expect(about).toBe('2027-01')
    })

    it('reads the past days a page at a time', async () => {
        const asked = answerWith(dailyMapFixtureResponse('days'))
        const { rows, total } = await fetchPastDays('', { limit: 25, offset: 50 })

        expect(asked().pathname + asked().search).toBe('/v2/daily-map/days?limit=25&offset=50')
        expect([rows.length, total]).toEqual([6, 40])
    })

    it('knows an address that has no list from a failed request', async () => {
        answerWith(dailyMapErrorResponse('daily_map_day_not_found'))
        await expect(fetchDayRanking('2027-02-09')('', PAGE).catch(isMissingPlace)).resolves.toBe(true)
        answerWith(dailyMapErrorResponse('daily_map_month_invalid'))
        await expect(fetchBoardRanking('month', '2099-01')('', PAGE).catch(isMissingPlace)).resolves.toBe(true)
        answerWith(new Response('{}', { status: 500 }))
        await expect(fetchDayRanking('2027-02-01')('', PAGE).catch(isMissingPlace)).resolves.toBe(false)
    })
})
