import { describe, expect, it } from 'vitest'
import { rushRatingFixture } from '@/app/utils/fixtures/rushRatingFixtures'
import { compareRushPoints, earnsRushPoints, rushPointsByPlayer, rushPointsOf } from './rushPoints'

const POINTS = rushPointsByPlayer(rushRatingFixture('mapPoints'))

describe('rush points on the map leaderboard', () => {
    it('gives a player the points of their place, whatever type their id has', () => {
        expect(rushPointsOf(POINTS, '102')).toBe(63.1)
        expect(rushPointsOf(POINTS, 102)).toBe(63.1)
    })

    it('has no points for a player without a certified time', () => {
        expect(rushPointsOf(POINTS, '999')).toBeNull()
    })

    it('has nothing to show for a map where nobody has a counting time', () => {
        expect(rushPointsByPlayer(rushRatingFixture('mapPointsEmpty'))).toBeNull()
        expect(rushPointsOf(null, '102')).toBeNull()
    })

    it('applies to active solo maps only', () => {
        expect(earnsRushPoints({ required_players: 1, active: true })).toBe(true)
        expect(earnsRushPoints({ required_players: 2, active: true })).toBe(false)
        expect(earnsRushPoints({ required_players: 1, active: false })).toBe(false)
    })

    it('sorts by points and keeps missing values last in both directions', () => {
        const values = [null, 50, 100, null, 63.1]

        expect(values.toSorted((a, b) => compareRushPoints(a, b, 'desc'))).toEqual([100, 63.1, 50, null, null])
        expect(values.toSorted((a, b) => compareRushPoints(a, b, 'asc'))).toEqual([50, 63.1, 100, null, null])
    })
})
