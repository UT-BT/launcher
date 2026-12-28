import { afterEach, describe, expect, it, vi } from 'vitest'
import type { RushPeriodState } from '@/app/utils/api'
import { rushPeriodErrorResponse, rushRatingFixture } from '@/app/utils/fixtures/rushRatingFixtures'
import { fetchPeriodRanking, isMissingPeriod } from './periodRanking'

function servePeriod(state: RushPeriodState, { without }: { without?: string } = {}) {
    const month = { ...rushRatingFixture('periodMonthFinal'), state }
    const { provisional, ...noAwards } = rushRatingFixture('winnersProvisional')
    const winners = state === 'final'
        ? { ...noAwards, provisional: [], total: 1, periods: [{ key: month.key, kind: 'month', winners: provisional }] }
        : { ...noAwards, provisional }
    const fetchMock = vi.fn(async (input: string | URL) => {
        const { pathname, searchParams } = new URL(String(input))
        if (pathname.endsWith('/winners')) return Response.json({ success: true, data: winners })
        const found = month.rows.filter(row => row.alias !== without && (row.alias ?? '').toLowerCase().includes(searchParams.get('search') ?? ''))
        const offset = Number(searchParams.get('offset') ?? 0)
        const rows = found.slice(offset, offset + Number(searchParams.get('limit')))
        return Response.json({ success: true, data: { ...month, total: found.length, rows } })
    })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
}

const load = (params: { limit: number; offset?: number; search?: string }) => fetchPeriodRanking('token', '2027-01', 'score', params)

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('fetchPeriodRanking', () => {
    it.each([{ limit: 10, offset: 0 }, { limit: 10, offset: 10 }, { limit: 10, offset: 0, search: 'bravo' }])('knows the winner of a closed period on %o', async params => {
        for (const state of ['provisional', 'final'] as const) {
            servePeriod(state)
            expect((await load(params)).about).toMatchObject({ key: '2027-01', state, winner: { alias: 'Alpha', value: 4964.2 } })
        }
    })

    it.each([0, 10])('keeps the winner who is missing from the ranking, at offset %i', async offset => {
        servePeriod('final', { without: 'Alpha' })
        const ranking = await load({ limit: 10, offset })
        expect(ranking.rows.map(row => row.rank)).not.toContain(1)
        expect(ranking.about?.winner?.alias).toBe('Alpha')
    })

    it('does not ask for the winner of an open period', async () => {
        const fetchMock = servePeriod('open')
        expect((await load({ limit: 10, offset: 10 })).about?.winner).toBeNull()
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('tells a period that does not exist from another failure', async () => {
        vi.stubGlobal('fetch', async () => rushPeriodErrorResponse('rush_period_not_found'))
        expect(isMissingPeriod(await load({ limit: 10 }).catch(error => error))).toBe(true)
        vi.stubGlobal('fetch', async () => new Response('{}', { status: 500 }))
        expect(isMissingPeriod(await load({ limit: 10 }).catch(error => error))).toBe(false)
    })
})
