import { describe, expect, it } from 'vitest'
import type { RushHistoryDay } from '@/app/utils/api'
import { DAY_MS } from '@/app/utils/chartBuckets'
import { rushRatingFixture } from '@/app/utils/fixtures/rushRatingFixtures'
import { formatRushTick, rushHistoryPoints, rushHistoryTicks } from './rushHistory'

function dayText(time: number): string {
    return new Date(time).toISOString().slice(0, 10)
}

function daysFrom(first: string, count: number, rating: (index: number) => number): RushHistoryDay[] {
    return Array.from({ length: count }, (_, index) => ({
        day: dayText(Date.parse(first) + index * DAY_MS),
        rating: rating(index),
        rank: 1,
    }))
}

function shown(points: ReturnType<typeof rushHistoryPoints>): [string, number | null][] {
    return points.map(point => [dayText(point.time), point.rating])
}

describe('rushHistoryPoints', () => {
    it('gives no points without a history', () => {
        expect(rushHistoryPoints([], 'all')).toEqual([])
    })

    it('marks one single day, which has no line to show it', () => {
        const points = rushHistoryPoints([{ day: '2027-01-14', rating: 812.4, rank: 9 }], 'all')
        expect(points).toEqual([{ time: Date.UTC(2027, 0, 14), rating: 812.4, marked: true }])
    })

    it('keeps every day of a short history and marks only the newest', () => {
        const points = rushHistoryPoints(daysFrom('2027-01-01', 60, index => 1000 + index), 'all')
        expect(points).toHaveLength(60)
        expect(points.filter(point => point.marked).map(point => dayText(point.time))).toEqual(['2027-03-01'])
    })

    it('breaks the line over days without an entry instead of drawing a rating for them', () => {
        const days = [
            { day: '2027-01-01', rating: 100, rank: 1 },
            { day: '2027-01-02', rating: 90, rank: 1 },
            { day: '2027-01-06', rating: 50, rank: 1 },
            { day: '2027-01-07', rating: 60, rank: 1 },
        ]
        expect(shown(rushHistoryPoints(days, 'all'))).toEqual([
            ['2027-01-01', 100],
            ['2027-01-02', 90],
            ['2027-01-03', null],
            ['2027-01-06', 50],
            ['2027-01-07', 60],
        ])
    })

    it('marks a day that stands alone between two breaks', () => {
        const days = [
            { day: '2027-01-01', rating: 100, rank: 1 },
            { day: '2027-01-02', rating: 90, rank: 1 },
            { day: '2027-01-05', rating: 50, rank: 1 },
            { day: '2027-01-08', rating: 60, rank: 1 },
            { day: '2027-01-09', rating: 61, rank: 1 },
        ]
        expect(rushHistoryPoints(days, 'all').filter(point => point.marked).map(point => dayText(point.time)))
            .toEqual(['2027-01-05', '2027-01-09'])
    })

    it('thins four years but keeps both ends, the peak and the low', () => {
        const days = daysFrom('2023-01-15', 1461, index => {
            if (index === 700) return 30_000
            if (index === 903) return 12
            return 10_000 + (index % 7)
        })
        const points = rushHistoryPoints(days, 'all')
        expect(points.length).toBeLessThanOrEqual(400)
        expect(points.length).toBeGreaterThan(100)
        const ratings = shown(points)
        expect(ratings[0]).toEqual(['2023-01-15', 10_000])
        expect(ratings.at(-1)).toEqual(['2027-01-14', 10_004])
        expect(ratings).toContainEqual(['2024-12-15', 30_000])
        expect(ratings).toContainEqual(['2025-07-06', 12])
        expect(points.map(point => point.time)).toEqual([...points].map(point => point.time).sort((a, b) => a - b))
    })

    it('keeps a break in a thinned history', () => {
        const days = daysFrom('2023-01-15', 1461, () => 500).filter((_, index) => index < 600 || index > 602)
        const points = rushHistoryPoints(days, 'all')
        expect(shown(points).filter(([, rating]) => rating === null)).toEqual([['2024-09-06', null]])
    })

    it('counts 3 months and 1 year back from the newest entry', () => {
        const days = daysFrom('2023-01-15', 1461, () => 500)
        expect(shown(rushHistoryPoints(days, '3m'))[0][0]).toBe('2026-10-14')
        expect(shown(rushHistoryPoints(days, '1y'))[0][0]).toBe('2026-01-14')
        expect(shown(rushHistoryPoints(days, 'all'))[0][0]).toBe('2023-01-15')
    })

    it('starts on the last day of a shorter month', () => {
        const days = daysFrom('2027-01-01', 151, () => 500)
        expect(shown(rushHistoryPoints(days, 'all')).at(-1)![0]).toBe('2027-05-31')
        expect(shown(rushHistoryPoints(days, '3m'))[0][0]).toBe('2027-02-28')
    })

    it('reads the contract history with its one gap', () => {
        const points = rushHistoryPoints(rushRatingFixture('userHistory').days, 'all')
        expect(points.filter(point => point.rating !== null)).toHaveLength(86)
        expect(points.filter(point => point.rating === null)).toHaveLength(1)
    })
})

describe('rushHistoryTicks', () => {
    function labels(days: RushHistoryDay[]): string[] {
        const points = rushHistoryPoints(days, 'all')
        return rushHistoryTicks(points).map(tick => formatRushTick(tick, points))
    }

    it('gives one tick for one day', () => {
        expect(labels(daysFrom('2027-01-14', 1, () => 5))).toEqual(['Jan 14'])
    })

    it('spreads whole days over a short history', () => {
        expect(labels(daysFrom('2027-01-01', 60, () => 5))).toEqual(['Jan 1', 'Jan 13', 'Jan 25', 'Feb 6', 'Feb 18'])
    })

    it('puts the ticks of a year on the first of a month', () => {
        expect(labels(daysFrom('2026-01-14', 366, () => 5)))
            .toEqual(['Apr 2026', 'Jul 2026', 'Oct 2026', 'Jan 2027'])
    })

    it('puts the ticks of four years a year apart', () => {
        expect(labels(daysFrom('2023-01-15', 1461, () => 5))).toEqual(['Jan 2024', 'Jan 2025', 'Jan 2026', 'Jan 2027'])
    })
})
