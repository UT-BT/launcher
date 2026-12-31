import { describe, expect, it } from 'vitest'
import { dailyMapFixture } from '@/app/utils/fixtures/dailyMapFixtures'
import { goalView, ownStatus } from './dailyMapStatus'

function statusOf(name: Parameters<typeof dailyMapFixture>[0]) {
    const today = dailyMapFixture(name as 'todayLive')
    return ownStatus(today.me!, today.day!)
}

describe('goalView', () => {
    it('counts the players on the way to the goal', () => {
        expect(goalView({ target: 10, players: 4, reached: false })).toEqual({ text: '4 of 10 players', percent: 40 })
        expect(goalView({ target: 10, players: 0, reached: false })).toEqual({ text: '0 of 10 players', percent: 0 })
    })

    it('says that the goal is reached and never fills more than the bar', () => {
        expect(goalView({ target: 5, players: 6, reached: true })).toEqual({ text: 'Reached by 6 players', percent: 100 })
        expect(goalView({ target: 1, players: 1, reached: true })).toEqual({ text: 'Reached by 1 player', percent: 100 })
    })
})

describe('ownStatus', () => {
    it('shows the streak, the freezes and the month of a player who has capped the map', () => {
        expect(statusOf('todayLive')).toEqual({
            label: 'Capped',
            note: null,
            facts: [
                { label: 'Streak', value: '12 days' },
                { label: 'Longest streak', value: '20 days' },
                { label: 'Freezes', value: '1' },
                { label: 'Capped this month', value: '2' },
                { label: 'Rush bonus this month', value: '15 points' },
            ],
        })
    })

    it('says so while the player has not capped it', () => {
        expect(statusOf('todayLiveNotDone')).toMatchObject({ label: 'Not capped yet', note: null })
    })

    it('says nothing about points on a day without a bonus', () => {
        expect(JSON.stringify(statusOf('todayNoBonus'))).not.toMatch(/bonus|points/i)
    })

    it('calms a player who missed a hard or a cancelled day', () => {
        const me = { ...dailyMapFixture('todayLive').me!, done: false, row: null }
        expect(ownStatus(me, dailyMapFixture('todayGoalReached').day!)).toMatchObject({ label: 'Not capped yet', note: 'Missing a hard day never breaks a streak.' })
        expect(ownStatus(me, dailyMapFixture('todayCancelled').day!)).toMatchObject({ label: 'Not capped', note: 'A cancelled day never breaks a streak.' })
    })

    it('speaks of one day and one point in the singular', () => {
        const me = { ...dailyMapFixture('todayLive').me!, streak: { current: 1, longest: 1, freezes: 0 } }
        expect(ownStatus(me, dailyMapFixture('todayLive').day!).facts.slice(0, 3)).toEqual([
            { label: 'Streak', value: '1 day' },
            { label: 'Longest streak', value: '1 day' },
            { label: 'Freezes', value: '0' },
        ])
    })
})
