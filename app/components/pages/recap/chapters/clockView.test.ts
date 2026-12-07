import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { buildStory } from '../storyView'
import { storyContext } from '../storyContextFixture'
import type { Chapter } from '../storyTypes'
import { clockSlide, type ClockMain } from './clockView'

const TUESDAY_HEAVY = [3, 9, 2, 2, 2, 1, 1]
const EVENING = Array.from({ length: 24 }, (_, hour) => (hour === 19 ? 6 : 1))

function withClock(base: PlayerRecap, clock: Partial<Chapter<'clock'>>): PlayerRecap {
    return { ...base, chapters: { ...base.chapters, clock: { ...(base.chapters.clock as Chapter<'clock'>), ...clock } } }
}

function slideOf(recap: PlayerRecap, ctx = storyContext()) {
    const slide = clockSlide(recap, ctx)
    if (!slide) throw new Error('expected a clock slide')
    return { ...slide, main: slide.main as ClockMain }
}

function plainTuesday(clock: Partial<Chapter<'clock'>> = {}): PlayerRecap {
    return withClock(recapFixture('full'), { hours: EVENING, weekday: TUESDAY_HEAVY, peak_hour: 19, night_share: 0.1, weekend_share: 0.2, ...clock })
}

describe('clockSlide', () => {
    it('drops out when the recap has no clock chapter', () => {
        const { clock: _absent, ...chapters } = recapFixture('full').chapters
        expect(clockSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
        expect(clockSlide(recapFixture('caps-only-2023'), storyContext())).toBeNull()
    })

    it('leads with the peak hour on the night palette', () => {
        const slide = slideOf(recapFixture('full'))
        expect(slide).toMatchObject({ key: 'clock', palette: 'night', durationMs: 20_000, label: 'When You Play' })
        expect(slide.lede).toEqual([{ text: 'You come alive at ' }, { text: '20:00', mark: 'accent' }, { text: '.' }])
    })

    it('draws the 24 hours with the peak, and the weekday bars with the best day', () => {
        const { main } = slideOf(recapFixture('full'))
        expect(main.hours).toHaveLength(24)
        expect(main.peakHour).toBe(20)
        expect(main.peakLabel).toBe('20:00')
        expect(main.weekday).toHaveLength(7)
        expect(main.weekdayLabels).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
        expect(main.bestWeekday).toEqual({ day: 6, name: 'Sunday', hours: '43h' })
    })

    it('labels the zone it uses, the recap owner\'s for every viewer', () => {
        expect(slideOf(recapFixture('full')).main.zone).toBe('All times in Berlin time')
        expect(slideOf(recapFixture('full'), storyContext({ viewer: 'anonymous', hasOwnRecap: false })).main.zone).toBe('All times in Berlin time')
        expect(slideOf(withClock({ ...recapFixture('full'), time_zone: { name: 'UTC', source: 'server' } }, {})).main.zone).toBe('All times in UTC')
        expect(slideOf(recapFixture('full-pct')).main.zone).toBe('All times in Chicago time')
    })

    it('chooses the peak hour, the night share, the best day and the weekend share, in that order', () => {
        expect(slideOf(recapFixture('full')).tiles).toEqual([
            { label: 'Peak Hour', value: '20:00' },
            { label: 'After Midnight', value: '5%' },
            { label: 'Best Day', value: 'Sunday' },
            { label: 'Weekends', value: '35%' },
        ])
        const phone = buildStory(recapFixture('full'), storyContext({ layout: 'portrait' })).find(slide => slide.key === 'clock')
        expect(phone?.tiles.map(tile => tile.label)).toEqual(['Peak Hour', 'After Midnight'])
    })

    it('breaks a weekday tie towards the earlier day', () => {
        expect(slideOf(plainTuesday({ weekday: [2, 5, 5, 1, 1, 1, 1] })).main.bestWeekday.name).toBe('Tuesday')
    })

    describe('jokes', () => {
        it('starts from the weekday lines', () => {
            expect(slideOf(plainTuesday({ weekday: [9, 1, 1, 1, 1, 1, 1] })).joke).toBe('Your biggest day is Monday. A nice way to start your week.')
            expect(slideOf(plainTuesday({ weekday: [1, 1, 1, 1, 9, 1, 1] })).joke).toBe('Fridays are for BunnyTrack. Respect.')
            expect(slideOf(recapFixture('full-pct')).joke).toBe('Saturday is your day. Of course it is.')
            expect(slideOf(recapFixture('full')).joke).toBe('Sunday is your day. Rest is for the weak.')
        })

        it('has a line for a weekends-only short year', () => {
            expect(slideOf(recapFixture('short')).joke).toBe('Weekends only. A strict schedule.')
        })

        it('notices a night owl', () => {
            expect(slideOf(plainTuesday({ night_share: 0.42 })).joke).toBe('42% of your hours came after midnight. Sleep is optional for you.')
        })

        it('notices an early riser', () => {
            expect(slideOf(plainTuesday({ peak_hour: 8 })).joke).toBe('Peak hour 08:00. Records before breakfast, nice.')
        })

        it('has a line for a short visit', () => {
            const hours = Array.from({ length: 24 }, (_, hour) => (hour === 21 ? 0.5 : 0))
            expect(slideOf(plainTuesday({ hours, peak_hour: 21 })).joke).toBe("A short visit, right around 21:00. We'll take it.")
        })

        it('says nothing when no line fits', () => {
            expect(slideOf(plainTuesday()).joke).toBeNull()
        })
    })
})
