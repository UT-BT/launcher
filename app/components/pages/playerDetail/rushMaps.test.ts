import { describe, expect, it } from 'vitest'
import type { RushUserMap } from '@/app/utils/api'
import { rushRatingFixture } from '@/app/utils/fixtures/rushRatingFixtures'
import { decayedPoints, formatAge, rushMapRows, type RushMapSort } from './rushMaps'

function row(map: string, overrides: Partial<RushUserMap> = {}): RushUserMap {
    return {
        map: `CTF-BT-${map}`,
        place: 1,
        players: 20,
        place_points: 100,
        current_points: 100,
        cap_id: `cap-${map}`,
        cap_time_seconds: 60,
        set_at: '2027-01-01T00:00:00+00:00',
        age_days: 0,
        ...overrides,
    }
}

function names(rows: RushUserMap[]): string[] {
    return rows.map(({ map }) => map.replace('CTF-BT-', ''))
}

describe('decayedPoints', () => {
    it('gives the points left when they differ from the points for the place', () => {
        expect(decayedPoints({ place_points: 100, current_points: 25 })).toEqual({ placePoints: '100', current: '25' })
    })

    it('gives one value when both read the same', () => {
        expect(decayedPoints({ place_points: 100, current_points: 100 })).toEqual({ placePoints: null, current: '100' })
        expect(decayedPoints({ place_points: 100.2, current_points: 99.8 })).toEqual({ placePoints: null, current: '100' })
    })
})

describe('formatAge', () => {
    it.each([
        [0, 'Today'],
        [1, '1 day'],
        [59, '59 days'],
        [60, '2 months'],
        [364, '12 months'],
        [365, '1 year'],
        [548, '1.5 years'],
        [730, '2 years'],
    ])('reads %i days as %s', (days, text) => {
        expect(formatAge(days)).toBe(text)
    })
})

describe('rushMapRows', () => {
    const rows = [
        row('Bravo', { place: 3, cap_time_seconds: 90, age_days: 10, current_points: 50 }),
        row('Alpha', { place: 1, cap_time_seconds: 120, age_days: 700, current_points: 25 }),
        row('Charlie', { place: 1, cap_time_seconds: 30, age_days: 40, current_points: 80 }),
    ]

    it.each<[RushMapSort, 'asc' | 'desc', string[]]>([
        ['points', 'desc', ['Charlie', 'Bravo', 'Alpha']],
        ['points', 'asc', ['Alpha', 'Bravo', 'Charlie']],
        ['map', 'asc', ['Alpha', 'Bravo', 'Charlie']],
        ['map', 'desc', ['Charlie', 'Bravo', 'Alpha']],
        ['place', 'asc', ['Charlie', 'Alpha', 'Bravo']],
        ['place', 'desc', ['Bravo', 'Charlie', 'Alpha']],
        ['time', 'asc', ['Charlie', 'Bravo', 'Alpha']],
        ['time', 'desc', ['Alpha', 'Bravo', 'Charlie']],
        ['age', 'asc', ['Bravo', 'Charlie', 'Alpha']],
        ['age', 'desc', ['Alpha', 'Charlie', 'Bravo']],
    ])('sorts by %s %s, and equal rows by the points they give now', (field, direction, expected) => {
        expect(names(rushMapRows(rows, { query: '', field, direction }))).toEqual(expected)
    })

    it('filters by map name, ignoring case and spaces around it', () => {
        expect(names(rushMapRows(rows, { query: '  aRL ', field: 'points', direction: 'desc' }))).toEqual(['Charlie'])
        expect(rushMapRows(rows, { query: 'nothing', field: 'points', direction: 'desc' })).toEqual([])
    })

    it('does not match the prefix every map shares', () => {
        expect(rushMapRows(rows, { query: 'CTF', field: 'points', direction: 'desc' })).toEqual([])
    })

    it('keeps the order of the contract list', () => {
        const { rows: contract } = rushRatingFixture('userMaps')
        const sorted = rushMapRows(contract, { query: '', field: 'points', direction: 'desc' })
        expect(sorted.map(({ current_points }) => current_points)).toEqual(contract.map(({ current_points }) => current_points))
    })
})
