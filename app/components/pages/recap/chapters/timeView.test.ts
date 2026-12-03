import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { buildStory } from '../storyView'
import { storyContext } from '../storyContextFixture'
import type { Chapter } from '../storyTypes'
import { formatGrind, heroHours, roughDuration, timeSlide, type TimeMain } from './timeView'

function withTime(base: PlayerRecap, time: Partial<Chapter<'time'>>): PlayerRecap {
    return { ...base, chapters: { ...base.chapters, time: { ...(base.chapters.time as Chapter<'time'>), ...time } } }
}

function withoutGrind(base: PlayerRecap): PlayerRecap {
    const { grind_minutes_per_cap: _absent, ...time } = base.chapters.time as Chapter<'time'>
    return { ...base, chapters: { ...base.chapters, time } }
}

function slideOf(recap: PlayerRecap) {
    const slide = timeSlide(recap, storyContext())
    if (!slide) throw new Error('expected a time slide')
    return { ...slide, main: slide.main as TimeMain }
}

describe('timeSlide', () => {
    it('drops out when the recap has no time chapter', () => {
        const { time: _absent, ...chapters } = recapFixture('full').chapters
        expect(timeSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
        expect(timeSlide(recapFixture('caps-only-2023'), storyContext())).toBeNull()
    })

    it('leads with the hours in days, and the growth against last year', () => {
        const slide = slideOf(recapFixture('full'))
        expect(slide).toMatchObject({ key: 'time', palette: 'aurum', durationMs: 20_000, label: 'Time Playing' })
        expect(slide.lede).toEqual([
            { text: "That's " },
            { text: 'over 10 days', mark: 'accent' },
            { text: ' of BunnyTrack, 2.7× compared to 2025.' },
        ])
        expect(slide.main).toMatchObject({ hours: '242', previous: { year: 2025, hours: '88.3h' } })
    })

    it('leaves the growth out without last year\'s hours', () => {
        const slide = slideOf(recapFixture('full-pct'))
        expect(slide.lede.map(part => part.text).join('')).toBe("That's nearly 2 days of BunnyTrack.")
        expect(slide.main.previous).toBeNull()
    })

    it('says hours and minutes for a short year', () => {
        expect(roughDuration(0.6)).toBe('36 minutes')
        expect(roughDuration(0.001)).toBe('a minute')
        expect(roughDuration(18.4)).toBe('18.4 hours')
        expect(roughDuration(30)).toBe('over a day')
        expect(roughDuration(241.6)).toBe('over 10 days')
        expect(slideOf(recapFixture('short')).lede[1].text).toBe('36 minutes')
        expect(slideOf(recapFixture('short')).main.hours).toBe('0.6')
        expect(heroHours(43.2)).toBe('43.2')
        expect(heroHours(241.6)).toBe('242')
    })

    describe('standing', () => {
        it('shows a rank in the top 10', () => {
            expect(slideOf(recapFixture('full')).main.standing).toBe('#4 of 187')
        })

        it('shows a percentile in the top half', () => {
            expect(slideOf(recapFixture('full-pct')).main.standing).toBe('Top 21%')
        })

        it('shows nothing below the median', () => {
            expect(slideOf(recapFixture('cup-crew')).main.standing).toBeNull()
        })
    })

    it('draws the monthly line with its peak month', () => {
        const { main } = slideOf(recapFixture('full'))
        expect(main.months).toHaveLength(12)
        expect(main.monthLabels).toHaveLength(12)
        expect(main.peak).toEqual({ month: 8, label: 'Sep', hours: '44.6h' })
    })

    describe('tiles (priority order)', () => {
        it('orders Longest sitting, Home server, Spectating, Grind, Second home', () => {
            expect(slideOf(recapFixture('full')).tiles).toEqual([
                { label: 'Longest Session', value: '7.2h · Aug 16', tone: 'playtime' },
                { label: 'Home Server', value: '168.2h · on Test Public EU', tone: 'playtime' },
                { label: 'Spectating', value: '63.1h' },
                { label: 'Time per Cap', value: '8 min per cap', tone: 'playtime' },
                { label: 'Second Home', value: '51.9h · on Test Public NA', tone: 'playtime' },
            ])
        })

        it('shows the first four in landscape and the first two on a phone', () => {
            const landscape = buildStory(recapFixture('full'), storyContext({ today: '2026-11-20' })).find(slide => slide.key === 'time')
            expect(landscape?.tiles.map(tile => tile.label)).toEqual(['Longest Session', 'Home Server', 'Spectating', 'Time per Cap'])
            const portrait = buildStory(recapFixture('full'), storyContext({ layout: 'portrait' })).find(slide => slide.key === 'time')
            expect(portrait?.tiles.map(tile => tile.label)).toEqual(['Longest Session', 'Home Server'])
        })

        it('drops the grind tile cleanly when it is absent, so the second home moves up', () => {
            expect(slideOf(withoutGrind(recapFixture('full'))).tiles.map(tile => tile.label))
                .toEqual(['Longest Session', 'Home Server', 'Spectating', 'Second Home'])
        })

        it('skips spectating at zero and a missing second server', () => {
            expect(slideOf(recapFixture('full-pct')).tiles.map(tile => tile.label)).toEqual(['Longest Session', 'Home Server', 'Time per Cap'])
            expect(slideOf(withoutGrind(recapFixture('cup-predictor'))).tiles.map(tile => tile.label))
                .toEqual(['Longest Session', 'Home Server', 'Spectating'])
        })

        it('reads grind in minutes, or in hours from an hour per cap', () => {
            expect(formatGrind(1)).toBe('1 min per cap')
            expect(formatGrind(59)).toBe('59 min per cap')
            expect(formatGrind(60)).toBe('1.0h per cap')
            expect(formatGrind(84)).toBe('1.4h per cap')
        })

        it('formats the longest sitting\'s date as the served local date', () => {
            expect(slideOf(withTime(recapFixture('full'), { longest: { hours: 2, map: 'CTF-BT-TestCascade', at: '2026-01-01' } })).tiles[0].value).toBe('2h · Jan 1')
        })
    })

    describe('jokes', () => {
        it('starts from the part-time job line for a big month', () => {
            expect(slideOf(recapFixture('full')).joke).toBe("September alone: 44.6 hours. That's a full-time job!")
        })

        it('notices a slow grind', () => {
            const recap = withTime(recapFixture('full-pct'), { grind_minutes_per_cap: 150 })
            expect(slideOf(recap).joke).toBe('2.5 hours of playing for every cap. Persistence is a virtue.')
        })

        it('notices a fast grind', () => {
            expect(slideOf(withTime(recapFixture('full-pct'), { grind_minutes_per_cap: 4 })).joke).toBe('A cap every 4 minutes. No time wasted.')
            expect(slideOf(withTime(recapFixture('full-pct'), { grind_minutes_per_cap: 1 })).joke).toBe('A cap every minute. No time wasted.')
        })

        it('asks about more spectating than running', () => {
            expect(slideOf(recapFixture('cup-crew')).joke).toBe('41.7 hours spectating, more than you played. Learning, lurking, or stealing runs?')
        })

        it('notices a big jump on last year', () => {
            expect(slideOf(recapFixture('hidden-self')).joke).toBe("3.1× your 2025. We're happy to have you.")
        })

        it('has a line for a short year', () => {
            const recap = withTime(recapFixture('short'), { spectating_hours: 0 })
            expect(slideOf(recap).joke).toBe('36 minutes on the clock. Every run starts somewhere.')
        })

        it('says nothing when no line fits', () => {
            expect(slideOf(recapFixture('full-pct')).joke).toBeNull()
        })
    })
})
