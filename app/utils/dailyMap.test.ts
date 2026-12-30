import { describe, expect, it } from 'vitest'
import { dailyMapCountdown, dailyMapDayLabel, dailyMapPointsText } from './dailyMap'

describe('dailyMapDayLabel', () => {
    it('names the day by its own date, whatever the zone of the reader', () => {
        expect(dailyMapDayLabel('2027-02-02')).toBe('Tue, Feb 2, 2027')
        expect(dailyMapDayLabel('2026-12-31')).toBe('Thu, Dec 31, 2026')
    })

    it('shows a dash for something that is not a day', () => {
        for (const value of ['', 'soon', '2027-13-40', '2027-02-30', null, undefined]) expect(dailyMapDayLabel(value)).toBe('—')
    })
})

describe('dailyMapCountdown', () => {
    const END = '2027-02-03T18:00:00+00:00'
    const before = (seconds: number) => Date.parse(END) - seconds * 1000

    it.each([
        [25 * 3600, '25h 00m 00s'],
        [24 * 3600 - 1, '23h 59m 59s'],
        [3605, '1h 00m 05s'],
        [3599, '59m 59s'],
        [61, '1m 01s'],
        [59, '59s'],
        [1, '1s'],
        [0.2, '1s'],
    ])('with %s seconds left reads %s', (seconds, text) => {
        expect(dailyMapCountdown(END, before(seconds))).toBe(text)
    })

    it('has nothing to say once the time is over or unknown', () => {
        expect(dailyMapCountdown(END, before(0))).toBeNull()
        expect(dailyMapCountdown(END, before(-60))).toBeNull()
        expect(dailyMapCountdown('', before(60))).toBeNull()
        expect(dailyMapCountdown(null, before(60))).toBeNull()
    })
})

describe('dailyMapPointsText', () => {
    it('gives both amounts until the shared goal is reached, then the doubled one', () => {
        expect(dailyMapPointsText({ now: 5, with_goal: 10 })).toBe('5 Rush points, 10 with the shared goal')
        expect(dailyMapPointsText({ now: 10, with_goal: 10 })).toBe('10 Rush points')
    })

    it('says nothing while the day gives no points', () => {
        expect(dailyMapPointsText(null)).toBeNull()
        expect(dailyMapPointsText(undefined)).toBeNull()
    })
})
