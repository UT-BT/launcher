import { describe, expect, it } from 'vitest'
import type { RushTrophy } from '@/app/utils/api'
import { rushRatingFixture } from '@/app/utils/fixtures/rushRatingFixtures'
import { formatRushBonus, formatRushGain, formatRushPeriod, hasRushResults, rushTrophies } from './rushResults'

function trophy(kind: RushTrophy['kind'], period: string, value = 100, awarded = '2028-01-02T00:05:00+00:00'): RushTrophy {
    return { kind, period, value, awarded_at: awarded }
}

describe('hasRushResults', () => {
    it('is true for a rating, a trophy or a bonus this month, and false without any', () => {
        const unranked = rushRatingFixture('userUnranked')
        expect(hasRushResults(rushRatingFixture('user'))).toBe(true)
        expect(hasRushResults(unranked)).toBe(false)
        expect(hasRushResults({ ...unranked, trophies: [trophy('month', '2027-01')] })).toBe(true)
        expect(hasRushResults({ ...unranked, month: { ...unranked.month, score: 15, bonus: 15 } })).toBe(true)
        expect(hasRushResults({ ...unranked, month: { ...unranked.month, bonus: 0 } })).toBe(false)
    })
})

describe('formatRushPeriod', () => {
    it('names a month and a year', () => {
        expect(formatRushPeriod('2027-01')).toBe('January 2027')
        expect(formatRushPeriod('2027')).toBe('2027')
        expect(formatRushPeriod('')).toBe('')
    })
})

describe('formatRushGain', () => {
    it('signs a gain and a loss, and leaves zero alone', () => {
        expect(formatRushGain(1402.5)).toBe('+1,403')
        expect(formatRushGain(-12.4)).toBe('−12')
        expect(formatRushGain(0)).toBe('0')
        expect(formatRushGain(-0.3)).toBe('0')
    })
})

describe('formatRushBonus', () => {
    it('signs a bonus', () => {
        expect(formatRushBonus(100)).toBe('+100')
        expect(formatRushBonus(5)).toBe('+5')
    })

    it('is nothing without a bonus', () => {
        expect(formatRushBonus(0)).toBeNull()
        expect(formatRushBonus(undefined)).toBeNull()
    })
})

describe('rushTrophies', () => {
    it('lists the newest period first, the year before its December', () => {
        const trophies = [
            trophy('month', '2027-12'),
            trophy('rising', '2027-02', 50, '2028-03-01T00:00:00+00:00'),
            trophy('month', '2028-01'),
            trophy('year', '2027'),
        ]
        expect(rushTrophies(trophies).map(({ period }) => period)).toEqual(['January 2028', '2027', 'December 2027', 'February 2027'])
    })

    it('gives the title, the period and the value of the contract trophies', () => {
        expect(rushTrophies(rushRatingFixture('user').trophies)).toEqual([
            { kind: 'year', key: 'year-2027', title: 'Rusher of the Year', period: '2027', label: 'Rating', value: '21,875' },
            { kind: 'month', key: 'month-2027-12', title: 'Rusher of the Month', period: 'December 2027', label: 'Rating', value: '1,987' },
            { kind: 'rising', key: 'rising-2027-11', title: 'Rising Rusher of the Month', period: 'November 2027', label: 'Rating gained', value: '+645' },
        ])
    })
})
