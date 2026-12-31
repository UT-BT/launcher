import { describe, expect, it } from 'vitest'
import { dailyMapFixture } from '@/app/utils/fixtures/dailyMapFixtures'
import { howItWorks, todayView } from './todayView'

describe('todayView', () => {
    it.each([
        ['todayLive', { kind: 'live', points: '5 Rush points, 10 with the shared goal', own: true }],
        ['todayLiveNotDone', { kind: 'live', points: '5 Rush points, 10 with the shared goal', own: true }],
        ['todaySignedOut', { kind: 'live', points: '5 Rush points, 10 with the shared goal', own: false }],
        ['todayGoalReached', { kind: 'live', points: '10 Rush points', own: true }],
        ['todayNoBonus', { kind: 'live', points: null, own: true }],
        ['todayCancelled', { kind: 'cancelled', points: null, own: true }],
    ] as const)('shows %s', (name, { kind, points, own }) => {
        const today = dailyMapFixture(name)
        expect(todayView(today)).toEqual({ kind, day: today.day, points, me: own ? today.me : null })
    })

    it('waits for the first day, and for the next one after a day without a map', () => {
        const none = dailyMapFixture('todayNone')
        expect(todayView(none)).toEqual({ kind: 'first' })
        expect(todayView({ ...none, previous: dailyMapFixture('todayLive').previous })).toEqual({ kind: 'gap' })
    })
})

describe('howItWorks', () => {
    const texts = (day: Parameters<typeof howItWorks>[0]) => howItWorks(day, '7:00 PM').flatMap(rule => [rule.title, rule.text]).join(' ')

    it('explains the day, capping the map, the streak and the shared goal', () => {
        expect(howItWorks(dailyMapFixture('todayLive').day, '7:00 PM').map(rule => rule.title)).toEqual(['One map a day', 'Capped', 'Streak', 'Shared goal'])
    })

    it('gives the start in the time of the reader', () => {
        expect(texts(null)).toContain('A new map starts every day at 7:00 PM your local time.')
        expect(texts(null)).not.toMatch(/Berlin/)
    })

    it('mentions points only when the day has them', () => {
        expect(texts(dailyMapFixture('todayLive').day)).toMatch(/Rush/)
        for (const day of [dailyMapFixture('todayNoBonus').day, null]) expect(texts(day)).not.toMatch(/Rush|point|bonus/i)
    })

    it('never uses the short name', () => {
        expect(texts(dailyMapFixture('todayLive').day)).not.toMatch(/MOTD/i)
    })
})
