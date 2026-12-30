import { describe, expect, it } from 'vitest'
import { dailyMapFixture } from '@/app/utils/fixtures/dailyMapFixtures'
import { isDayOver, reloadDelay, RELOAD_RETRY_MS, RELOAD_SOON_TRIES, runningDay, untilNextSecond } from './dailyMapClock'

const END = '2027-02-03T18:00:00+00:00'

describe('isDayOver', () => {
    it('turns true at the very end of the day', () => {
        expect(isDayOver(END, Date.parse(END) - 1)).toBe(false)
        expect(isDayOver(END, Date.parse(END))).toBe(true)
    })

    it('never ends a day whose end is unknown', () => {
        expect(isDayOver('', Date.parse(END))).toBe(false)
        expect(isDayOver(undefined, Date.parse(END))).toBe(false)
    })
})

describe('reloadDelay', () => {
    it('loads the new day within two seconds, never in the very moment it starts, and not for everyone at once', () => {
        expect(reloadDelay(0, 0)).toBeGreaterThanOrEqual(200)
        expect(reloadDelay(0, 1)).toBeLessThanOrEqual(2000)
        expect(reloadDelay(0, 1) - reloadDelay(0, 0)).toBeGreaterThanOrEqual(1000)
    })

    it('asks again soon a few times, then only every half minute', () => {
        for (const tries of [1, RELOAD_SOON_TRIES]) {
            expect(reloadDelay(tries, 0)).toBeGreaterThanOrEqual(2000)
            expect(reloadDelay(tries, 1)).toBeLessThanOrEqual(5000)
        }
        expect(reloadDelay(RELOAD_SOON_TRIES + 1, 0)).toBe(RELOAD_RETRY_MS)
        expect(RELOAD_RETRY_MS).toBeGreaterThanOrEqual(30_000)
    })
})

describe('untilNextSecond', () => {
    it('ends on the full second of the server clock', () => {
        const start = Date.parse(END)
        expect(untilNextSecond(start)).toBe(1000)
        expect(untilNextSecond(start + 1)).toBe(999)
        expect(untilNextSecond(start - 1)).toBe(1)
    })
})

describe('runningDay', () => {
    it.each(['todayLive', 'todayGoalReached', 'todayNoBonus', 'todayCancelled'] as const)('is the day of %s', name => {
        const today = dailyMapFixture(name)
        expect(runningDay(today)).toBe(today.day!.day)
    })

    it('is known without a map too, across a month and a year', () => {
        expect(runningDay(dailyMapFixture('todayNone'))).toBe('2026-12-23')
        expect(runningDay({ next_starts_at: '2027-03-01T18:00:00+00:00' })).toBe('2027-02-28')
        expect(runningDay({ next_starts_at: '2027-07-01T17:00:00+00:00' })).toBe('2027-06-30')
        expect(runningDay({ next_starts_at: '2027-01-01T18:00:00+00:00' })).toBe('2026-12-31')
    })

    it('is null while the server has not said when the next day starts', () => {
        expect(runningDay(null)).toBeNull()
        expect(runningDay({ next_starts_at: 'soon' })).toBeNull()
    })
})
