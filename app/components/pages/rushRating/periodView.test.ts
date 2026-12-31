import { describe, expect, it } from 'vitest'
import { rushRatingFixture, type RushRatingFixtureName } from '@/app/utils/fixtures/rushRatingFixtures'
import type { RushPeriodWinner, RushScorePeriod } from '@/app/utils/api'
import {
    awardedWinners, emptyPeriodMessage, firstAwardTime, isPeriodKey, isRunningPeriod, likelyWinner, periodStanding, periodSteps, raceResult, rankedPeriod, requestedPeriodKey,
    shownPeriodKey, winnerOfPeriod,
} from './periodView'

const ALPHA: RushPeriodWinner = { kind: 'month', user_id: '101', alias: 'Alpha', active_title: null, value: 1926.4, maps_counted: 15 }
const MARCH_2027 = Date.parse('2027-03-15T12:00:00Z')

function plainSpaces(text: string) {
    return text.replace(/\s/g, ' ')
}

function standing(name: RushRatingFixtureName, timezone = 'UTC') {
    const answer = rushRatingFixture(name) as RushScorePeriod
    const shown = periodStanding(rankedPeriod(answer, ALPHA), timezone)
    if (shown.state === 'open') return { ...shown, endsAt: plainSpaces(shown.endsAt) }
    if (shown.state === 'provisional') return { ...shown, awardsAt: plainSpaces(shown.awardsAt) }
    return shown
}

describe('periodStanding', () => {
    it('says when an open month or year ends, and names nobody', () => {
        expect(standing('periodMonthOpen')).toEqual({ state: 'open', endsAt: 'Feb 1, 2027, 12:00 AM UTC' })
        expect(standing('periodYearOpen')).toEqual({ state: 'open', endsAt: 'Jan 1, 2028, 12:00 AM UTC' })
    })

    it('names the likely winner of a provisional period and when the title is awarded', () => {
        const provisional = standing('periodMonthProvisional')
        expect(provisional).toMatchObject({ state: 'provisional', awardsAt: 'Feb 2, 2027, 12:00 AM UTC' })
        expect(provisional).toHaveProperty('winner.alias', 'Alpha')
    })

    it('names the winner of a final period', () => {
        const final = standing('periodMonthFinal')
        expect(final.state).toBe('final')
        expect(final).toHaveProperty('winner.alias', 'Alpha')
        expect(final).not.toHaveProperty('awardsAt')
    })

    it('has no winner when a closed period is empty', () => {
        const empty = rankedPeriod(rushRatingFixture('periodMonthFinal'), null)
        expect(periodStanding(empty, 'UTC')).toEqual({ state: 'final', winner: null })
        expect(periodStanding({ ...empty, state: 'provisional' }, 'UTC')).toMatchObject({ state: 'provisional', winner: null })
    })

    it('shows times in the time zone of the viewer', () => {
        expect(standing('periodMonthOpen', 'America/New_York')).toEqual({ state: 'open', endsAt: 'Jan 31, 2027, 7:00 PM EST' })
        expect(plainSpaces(firstAwardTime('America/New_York'))).toBe('Feb 1, 2027, 7:00 PM EST')
        expect(plainSpaces(firstAwardTime('UTC'))).toBe('Feb 2, 2027, 12:00 AM UTC')
    })
})

describe('winnerOfPeriod', () => {
    const awarded = rushRatingFixture('winners')
    const waiting = rushRatingFixture('winnersProvisional')

    it('reads the award of each race, and of the year', () => {
        expect(winnerOfPeriod(awarded, '2027-11', 'month')?.alias).toBe('[TST]-Charlie')
        expect(winnerOfPeriod(awarded, '2027-11', 'rising')?.alias).toBe('Alpha')
        expect(winnerOfPeriod(awarded, '2027', 'year')?.value).toBe(21874.9)
    })

    it('reads the likely winner before the award', () => {
        expect(winnerOfPeriod(waiting, '2027-01', 'month')?.alias).toBe('Alpha')
        expect(winnerOfPeriod(waiting, '2027-01', 'rising')?.alias).toBe('Bravo')
    })

    it('knows nobody for a title without a winner and for another period', () => {
        const [month] = awarded.periods[1].winners
        expect(winnerOfPeriod({ ...awarded, periods: [{ ...awarded.periods[1], winners: [month] }] }, '2027-12', 'rising')).toBeNull()
        expect(winnerOfPeriod(awarded, '2027-10', 'month')).toBeNull()
        expect(winnerOfPeriod(waiting, '2027-02', 'month')).toBeNull()
    })
})

describe('likelyWinner', () => {
    const [month, rising] = rushRatingFixture('winnersProvisional').provisional
    const year = { ...month, kind: 'year' as const, period: '2027', value: 21874.9 }

    it('names the Rusher of the Month and of the Year, never the Rising Rusher', () => {
        expect(likelyWinner([rising, month, year], 'month')).toBe(month)
        expect(likelyWinner([rising, month, year], 'year')).toBe(year)
        expect(likelyWinner([rising], 'month')).toBeNull()
        expect(likelyWinner([], 'month')).toBeNull()
    })

    it('takes the period that ended last', () => {
        const later = { ...month, period: '2027-02' }
        expect(likelyWinner([month, later], 'month')).toBe(later)
        expect(likelyWinner([later, month], 'month')).toBe(later)
    })

    it('never names a winner from before the first period', () => {
        expect(likelyWinner([{ ...month, period: '2026-12' }], 'month')).toBeNull()
        expect(likelyWinner([{ ...year, period: '2026' }], 'year')).toBeNull()
    })
})

describe('isRunningPeriod', () => {
    const now = Date.parse('2028-01-01T10:00:00Z')

    it.each([
        ['month', undefined, true],
        ['month', '2028-01', true],
        ['month', '2027-12', false],
        ['month', '2028-02', false],
        ['year', '2028', true],
        ['year', '2027', false],
    ] as const)('%s %s: %s', (kind, period, running) => {
        expect(isRunningPeriod(kind, period, now)).toBe(running)
    })
})

describe('requestedPeriodKey', () => {
    it('asks for the running period when the address names none', () => {
        expect(requestedPeriodKey('month', undefined)).toBe('current-month')
        expect(requestedPeriodKey('year', undefined)).toBe('current-year')
        expect(requestedPeriodKey('month', '2027-02')).toBe('2027-02')
    })
})

describe('emptyPeriodMessage', () => {
    it('leaves the door open only while the period runs', () => {
        expect(emptyPeriodMessage('score', 'open')).toBe('Nobody has a rating yet.')
        expect(emptyPeriodMessage('rising', 'open')).toBe('Nobody has gained rating yet.')
        expect(emptyPeriodMessage('score', 'final')).toBe('Nobody had a rating in this period.')
        expect(emptyPeriodMessage('rising', 'provisional')).toBe('Nobody gained rating in this period.')
    })
})

describe('isPeriodKey', () => {
    it.each([['month', '2027-01'], ['month', '2031-12'], ['year', '2027'], ['year', '2030']] as const)('accepts the %s %s', (kind, key) => {
        expect(isPeriodKey(kind, key)).toBe(true)
    })

    it.each([
        ['month', '2026-12'], ['year', '2026'], ['month', '2027-13'], ['month', '2027-00'], ['month', '2027-1'],
        ['month', '2027'], ['year', '2027-01'], ['month', 'current-year'], ['year', 'nonsense'],
    ] as const)('refuses the %s %s', (kind, key) => {
        expect(isPeriodKey(kind, key)).toBe(false)
    })
})

describe('periodSteps', () => {
    it('steps to both sides of a month and a year', () => {
        expect(periodSteps('month', '2027-02', Date.parse('2027-06-15T12:00:00Z'))).toEqual({ earlier: { period: '2027-01' }, later: { period: '2027-03' } })
        expect(periodSteps('month', '2027-12', Date.parse('2028-06-15T12:00:00Z'))).toEqual({ earlier: { period: '2027-11' }, later: { period: '2028-01' } })
        expect(periodSteps('year', '2028', Date.parse('2030-06-15T12:00:00Z'))).toEqual({ earlier: { period: '2027' }, later: { period: '2029' } })
    })

    it('returns to the address without a period for the running one', () => {
        expect(periodSteps('month', '2027-02', MARCH_2027).later).toEqual({ period: undefined })
        expect(periodSteps('month', '2027-03', MARCH_2027).later).toBeNull()
    })

    it('never goes before January 2027', () => {
        expect(periodSteps('month', '2027-01', MARCH_2027).earlier).toBeNull()
        expect(periodSteps('year', '2027', MARCH_2027).earlier).toBeNull()
    })
})

describe('shownPeriodKey', () => {
    it('shows the period of the address, then the one that was answered, then the running one in UTC', () => {
        const newYearInAuckland = Date.parse('2027-12-31T20:00:00Z')
        expect(shownPeriodKey('month', '2027-02', '2027-03', MARCH_2027)).toBe('2027-02')
        expect(shownPeriodKey('month', undefined, '2027-04', MARCH_2027)).toBe('2027-04')
        expect(shownPeriodKey('month', undefined, undefined, newYearInAuckland)).toBe('2027-12')
        expect(shownPeriodKey('year', undefined, undefined, newYearInAuckland)).toBe('2027')
    })

    it('never shows a period before the first one', () => {
        const december2026 = Date.parse('2026-12-28T12:00:00Z')
        expect(shownPeriodKey('month', undefined, undefined, december2026)).toBe('2027-01')
        expect(shownPeriodKey('year', undefined, undefined, december2026)).toBe('2027')
    })
})

describe('awardedWinners', () => {
    const [year, december] = rushRatingFixture('winners').periods

    it('gives a month both of its titles, and a year one', () => {
        expect(awardedWinners(december).map(({ title, winner }) => [title, winner?.alias])).toEqual([
            ['Rusher of the Month', 'Alpha'],
            ['Rising Rusher of the Month', 'Bravo'],
        ])
        expect(awardedWinners(year).map(({ title, winner }) => [title, winner?.alias])).toEqual([['Rusher of the Year', 'Alpha']])
    })

    it('keeps the place of a title nobody won', () => {
        const [month] = december.winners
        expect(awardedWinners({ ...december, winners: [month] }).map(({ winner }) => winner?.alias)).toEqual(['Alpha', undefined])
    })
})

describe('raceResult', () => {
    it('tells a rating from a gain', () => {
        expect(raceResult('month', 1926.4)).toEqual({ value: '1,926', unit: 'Rating' })
        expect(raceResult('year', 21874.9)).toEqual({ value: '21,875', unit: 'Rating' })
        expect(raceResult('rising', 812.4)).toEqual({ value: '+812', unit: 'Rating gained' })
    })
})
