import { afterEach, describe, expect, it, vi } from 'vitest'
import { rushPeriodErrorResponse, rushRatingFixture, rushRatingFixtureResponse, type RushRatingFixtureName } from '@/app/utils/fixtures/rushRatingFixtures'
import { awardTimeLabel, loadRushTitles, rushTitleRows } from './rushTitles'

function stubApi(winners: RushRatingFixtureName, period: () => Response = () => rushRatingFixtureResponse('periodMonthProvisional')) {
    const fetchMock = vi.fn(async (input: string | URL) =>
        String(input).includes('/v2/rush/winners') ? rushRatingFixtureResponse(winners) : period())
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
}

function summary(rows: ReturnType<typeof rushTitleRows>) {
    return rows.map(row => [row.title, row.period, row.player.alias, row.value, row.unit, row.provisional])
}

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('rushTitleRows', () => {
    it('lists both monthly holders and the newest Rusher of the Year', () => {
        expect(summary(rushTitleRows(rushRatingFixture('winners')))).toEqual([
            ['Rusher of the Month', 'December 2027', 'Alpha', '1,987', 'Rating', false],
            ['Rising Rusher of the Month', 'December 2027', 'Bravo', '+932', 'Rating gained', false],
            ['Rusher of the Year', '2027', 'Alpha', '21,875', 'Rating', false],
        ])
    })

    it('lists the provisional winners before anyone holds a title', () => {
        expect(summary(rushTitleRows(rushRatingFixture('winnersProvisional')))).toEqual([
            ['Rusher of the Month', 'January 2027', 'Alpha', '1,926', 'Rating', true],
            ['Rising Rusher of the Month', 'January 2027', 'Bravo', '+812', 'Rating gained', true],
        ])
    })

    it('puts the provisional winners in place of the holders of the same titles and keeps the yearly winner', () => {
        const { holders } = rushRatingFixture('winners')
        const { provisional } = rushRatingFixture('winnersProvisional')
        const next = provisional.map(winner => ({ ...winner, period: '2028-01' }))

        expect(summary(rushTitleRows({ holders, provisional: next }))).toEqual([
            ['Rusher of the Month', 'January 2028', 'Alpha', '1,926', 'Rating', true],
            ['Rising Rusher of the Month', 'January 2028', 'Bravo', '+812', 'Rating gained', true],
            ['Rusher of the Year', '2027', 'Alpha', '21,875', 'Rating', false],
        ])
    })

    it('is empty before the first award', () => {
        expect(rushTitleRows(rushRatingFixture('winnersEmpty'))).toEqual([])
    })
})

describe('loadRushTitles', () => {
    it('asks when the titles are awarded only while winners are provisional', async () => {
        const fetchMock = stubApi('winnersProvisional')
        const titles = await loadRushTitles('token', null)

        expect(fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname)).toEqual(['/v2/rush/winners', '/v2/rush/periods/2027-01'])
        expect(titles.awardsAt).toBe('2027-02-02T00:00:00+00:00')

        const settled = stubApi('winners')
        expect((await loadRushTitles('token', null)).awardsAt).toBeNull()
        expect(settled).toHaveBeenCalledTimes(1)
    })

    it('keeps the provisional winners when the award time cannot be read', async () => {
        stubApi('winnersProvisional', () => rushPeriodErrorResponse('rush_period_not_found'))
        const titles = await loadRushTitles('token', null)

        expect(titles.awardsAt).toBeNull()
        expect(rushTitleRows(titles)).toHaveLength(2)
    })

    it('keeps the award time already shown for the same period when it cannot be read again', async () => {
        stubApi('winnersProvisional')
        const shown = await loadRushTitles('token', null)
        stubApi('winnersProvisional', () => rushPeriodErrorResponse('rush_period_not_found'))

        expect((await loadRushTitles('token', shown)).awardsAt).toBe('2027-02-02T00:00:00+00:00')

        const otherMonth = { ...shown, provisional: shown.provisional.map(winner => ({ ...winner, period: '2027-02' })) }
        expect((await loadRushTitles('token', otherMonth)).awardsAt).toBeNull()
    })
})

describe('awardTimeLabel', () => {
    it.each([
        ['America/New_York', /Feb 1\b.*7:00\sPM EST/],
        ['UTC', /Feb 2\b.*12:00\sAM UTC/],
        ['Asia/Kolkata', /Feb 2\b.*5:30\sAM GMT\+5:30/],
    ])('shows the award in the time zone %s', (timezone, expected) => {
        expect(awardTimeLabel('2027-02-02T00:00:00+00:00', timezone)).toMatch(expected)
    })

    it('has nothing to show without a time', () => {
        expect(awardTimeLabel(null, 'UTC')).toBeNull()
    })
})
