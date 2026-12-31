import { describe, expect, it } from 'vitest'
import type { DailyMapStreak, DailyMapToday } from '@/app/utils/dailyMapApi'
import { dailyMapFixture } from '@/app/utils/fixtures/dailyMapFixtures'
import { dailyMapCard, markReviewed } from './dailyMapCardView'

const AT_RISK = 'Your streak of 12 days ends unless you cap this map before the next one starts.'

function withStreak(today: DailyMapToday, streak: DailyMapStreak, done = false): DailyMapToday {
    return { ...today, me: { ...today.me!, done, row: done ? today.me!.row : null, streak } }
}

const live = () => dailyMapFixture('todayLive')
const unprotected = { current: 12, longest: 20, freezes: 0 }

describe('dailyMapCard', () => {
    it.each([
        ['todayLive', { live: true, own: true, places: 3 }],
        ['todayLiveNotDone', { live: true, own: true, places: dailyMapFixture('todayLiveNotDone').top.length }],
        ['todayGoalReached', { live: true, own: true, places: 3 }],
        ['todayNoBonus', { live: true, own: true, places: dailyMapFixture('todayNoBonus').top.length }],
        ['todaySignedOut', { live: true, own: false, places: 3 }],
        ['todayCancelled', { live: false, own: true, places: 2 }],
    ] as const)('shows %s', (name, { live, own, places }) => {
        const today = dailyMapFixture(name)
        const card = dailyMapCard(today, false)
        expect(card).toMatchObject({ day: today.day, live, me: own ? today.me : null })
        expect(card?.top).toHaveLength(places)
    })

    it('is not there without a map, also after earlier days', () => {
        const none = dailyMapFixture('todayNone')
        expect(dailyMapCard(none, false)).toBeNull()
        expect(dailyMapCard({ ...none, previous: live().previous }, false)).toBeNull()
    })

    it('never shows more than three places', () => {
        const today = live()
        expect(dailyMapCard({ ...today, top: [...today.top, ...today.top] }, false)?.top).toEqual(today.top)
    })
})

describe('the warning about the streak', () => {
    const warning = (today: DailyMapToday, dayOver = false) => dailyMapCard(today, dayOver)?.warning

    it('shows for a streak without a freeze on a map that is not capped yet', () => {
        expect(warning(withStreak(live(), unprotected))).toBe(AT_RISK)
        expect(warning(withStreak(live(), { current: 1, longest: 1, freezes: 0 }))).toBe(AT_RISK.replace('12 days', '1 day'))
    })

    it('stays away once the player has capped the map', () => {
        expect(warning(withStreak(live(), unprotected, true))).toBeNull()
    })

    it('stays away while a freeze covers the day', () => {
        expect(warning(withStreak(live(), { ...unprotected, freezes: 1 }))).toBeNull()
    })

    it('stays away without a streak to lose', () => {
        expect(warning(withStreak(live(), { ...unprotected, current: 0 }))).toBeNull()
    })

    it('stays away on a hard and on a cancelled day', () => {
        expect(warning(withStreak(dailyMapFixture('todayGoalReached'), unprotected))).toBeNull()
        expect(warning(withStreak(dailyMapFixture('todayCancelled'), unprotected))).toBeNull()
    })

    it('stays away once the day is over', () => {
        expect(warning(withStreak(live(), unprotected), true)).toBeNull()
    })

    it('stays away signed out', () => {
        expect(warning(dailyMapFixture('todaySignedOut'))).toBeNull()
    })
})

describe('markReviewed', () => {
    it('marks the map as reviewed and keeps the rest', () => {
        const cache = { today: live(), clockOffsetMs: 40, viewerId: '101' }
        expect(markReviewed(cache)).toEqual({ ...cache, today: { ...cache.today, me: { ...cache.today.me, reviewed: true } } })
    })

    it('leaves an answer without a player alone', () => {
        const cache = { today: dailyMapFixture('todaySignedOut'), clockOffsetMs: 0, viewerId: null }
        expect(markReviewed(cache)).toBe(cache)
    })
})
