import { describe, expect, it } from 'vitest'
import { dailyMapFixture } from '@/app/utils/fixtures/dailyMapFixtures'
import { authoredDaysText, dailyMapStats } from './dailyMapStats'

const user = dailyMapFixture('user')

describe('dailyMapStats', () => {
    it('gives the streaks, the maps capped and the wins', () => {
        expect(dailyMapStats(user)).toEqual([
            { label: 'Current streak', value: '12 days' },
            { label: 'Longest streak', value: '20 days' },
            { label: 'Maps capped', value: '34' },
            { label: 'Wins', value: '3' },
        ])
    })

    it('says one day, and keeps a streak that is over', () => {
        const stats = dailyMapStats({ ...user, streak: { current: 0, longest: 1, freezes: 0 }, done_total: 1, wins: 0 })
        expect(stats.map(({ value }) => value)).toEqual(['0 days', '1 day', '1', '0'])
    })

    it('is empty for a player without any day, also for a mapper', () => {
        expect(dailyMapStats(dailyMapFixture('userEmpty'))).toEqual([])
        expect(dailyMapStats({ ...dailyMapFixture('userEmpty'), authored_days: 4 })).toEqual([])
    })
})

describe('authoredDaysText', () => {
    it('counts how often the maps were Map of the Day', () => {
        expect(authoredDaysText(user)).toBe('Map of the Day 1 time')
        expect(authoredDaysText({ ...user, authored_days: 4 })).toBe('Map of the Day 4 times')
    })

    it('is nothing when they never were', () => {
        expect(authoredDaysText(dailyMapFixture('userEmpty'))).toBeNull()
    })
})
