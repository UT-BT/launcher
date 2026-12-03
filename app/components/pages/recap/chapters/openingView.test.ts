import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { buildStory } from '../storyView'
import { storyContext } from '../storyContextFixture'
import type { Chapter } from '../storyTypes'
import { gapMonth } from './openingJokes'
import { calendarLevel, calendarRange, openingSlide, type OpeningMain } from './openingView'

function withOpening(base: PlayerRecap, opening: Partial<Chapter<'opening'>>, runs?: PlayerRecap['chapters']['runs'] | null): PlayerRecap {
    const chapters = { ...base.chapters, opening: { ...(base.chapters.opening as Chapter<'opening'>), ...opening } }
    if (runs === null) delete chapters.runs
    else if (runs) chapters.runs = runs
    return { ...base, chapters }
}

function slideOf(recap: PlayerRecap) {
    const slide = openingSlide(recap, storyContext())
    if (!slide) throw new Error('expected an opening slide')
    return { ...slide, main: slide.main as OpeningMain }
}

describe('openingSlide', () => {
    it('drops out when the recap has no opening chapter', () => {
        const { opening: _absent, ...chapters } = recapFixture('full').chapters
        expect(openingSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })

    it('opens on the first cap, in the recap owner\'s zone', () => {
        const slide = slideOf(recapFixture('full'))
        expect(slide).toMatchObject({ key: 'opening', palette: 'classic', durationMs: 20_000, label: 'Where It Started' })
        expect(slide.lede).toEqual([
            { text: 'Your year began on ' },
            { text: 'Friday, January 2', mark: 'accent' },
            { text: ', at 20:41.' },
        ])
        expect(slide.main.firstCap).toEqual({ map: 'CTF-BT-TestLantern', time: '01:23.412', more: '1,733' })
    })

    it('moves the first cap\'s day with the zone', () => {
        const recap = withOpening(recapFixture('full'), { first_cap: { map: 'CTF-BT-TestLantern', at: '2026-03-04T02:30:00+00:00', time: 12.5 } })
        const chicago = { ...recap, time_zone: { name: 'America/Chicago', source: 'server' as const } }
        expect(slideOf(chicago).lede[1].text).toBe('Tuesday, March 3')
        expect(slideOf(chicago).lede[2].text).toBe(', at 20:30.')
        expect(slideOf(chicago).main.calendar.days.find(day => day.first)?.date).toBe('2026-03-03')
    })

    it('leaves out the "more caps" chip without a runs chapter or with one cap', () => {
        expect(slideOf(withOpening(recapFixture('full'), {}, null)).main.firstCap.more).toBeNull()
        const runs = recapFixture('full').chapters.runs as Chapter<'runs'>
        expect(slideOf(withOpening(recapFixture('full'), {}, { ...runs, caps: 1 })).main.firstCap.more).toBeNull()
    })

    it('lays the year out day by day, Monday first, through the window\'s last day', () => {
        const { calendar } = slideOf(recapFixture('full')).main
        expect(calendar.days).toHaveLength(348)
        expect(calendar.days[0]).toMatchObject({ date: '2026-01-01', column: 0, row: 3 })
        expect(calendar.days.at(-1)?.date).toBe('2026-12-14')
        expect(calendar.columns).toBe(51)
        expect(calendar.months.map(month => month.label)).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])
        expect(calendar.months[1]).toEqual({ label: 'Feb', column: 4 })
        expect(calendar.days.filter(day => day.first).map(day => day.date)).toEqual(['2026-01-02'])
        expect(calendar.days.filter(day => day.busiest).map(day => day.date)).toEqual(['2026-08-15'])
        expect(calendar.daysPlayed).toBe(141)
    })

    it('covers a whole earlier year', () => {
        expect(calendarRange(recapFixture('no-archetype'))).toEqual({ first: '2025-01-01', last: '2025-12-31' })
        expect(slideOf(recapFixture('no-archetype')).main.calendar.days).toHaveLength(365)
    })

    it('ends the live calendar on the window\'s last local day in the recap owner\'s zone', () => {
        const inZone = (name: string) => ({ ...recapFixture('full'), time_zone: { name, source: 'saved' as const } })
        expect(calendarRange(inZone('Australia/Sydney'))).toEqual({ first: '2026-01-01', last: '2026-12-14' })
        expect(calendarRange(inZone('America/New_York'))).toEqual({ first: '2026-01-01', last: '2026-12-13' })
        expect(slideOf(inZone('Australia/Sydney')).main.calendar.days.at(-1)?.date).toBe('2026-12-14')
    })

    it('shades days by hours played', () => {
        expect([0, 0.5, 0.75, 1.9, 2, 3.9, 4, 9].map(hours => calendarLevel(hours, 'hours'))).toEqual([0, 1, 2, 2, 3, 3, 4, 4])
        const days = slideOf(recapFixture('full')).main.calendar.days
        expect(days.find(day => day.date === '2026-01-10')?.level).toBe(4)
        expect(days.find(day => day.date === '2026-01-19')?.level).toBe(2)
        expect(days.find(day => day.date === '2026-01-11')?.level).toBe(0)
    })

    it('shows caps per day in a caps-only year, with the busiest caps day marked', () => {
        const slide = slideOf(recapFixture('caps-only-2023'))
        expect(slide.main.unit).toBe('caps')
        expect([0, 1, 2, 3, 4, 6, 7, 18].map(caps => calendarLevel(caps, 'caps'))).toEqual([0, 1, 2, 2, 3, 3, 4, 4])
        expect(slide.main.calendar.days.find(day => day.date === '2023-02-19')).toMatchObject({ level: 4, busiest: true })
        expect(slide.main.calendar.days.filter(day => day.busiest)).toHaveLength(1)
        expect(slide.tiles).toEqual([
            { label: 'Days Played', value: '88 of 365' },
            { label: 'Busiest Day', value: '18 caps · Feb 19', tone: 'caps' },
            { label: 'Cap Streak', value: '6 days', tone: 'caps' },
        ])
    })

    it('chooses days played, the busiest day, the cap streak and a typical day, in that order', () => {
        expect(slideOf(recapFixture('full')).tiles).toEqual([
            { label: 'Days Played', value: '141 of 348' },
            { label: 'Busiest Day', value: '9.4h · Aug 15', tone: 'playtime' },
            { label: 'Cap Streak', value: '16 days', tone: 'caps' },
            { label: 'An Average Day', value: '1.7h', tone: 'playtime' },
        ])
    })

    it('skips the tiles it has no value for', () => {
        const recap = withOpening(recapFixture('no-archetype'), {})
        expect(slideOf(recap).tiles).toEqual([
            { label: 'Days Played', value: '3 of 365' },
            { label: 'Busiest Day', value: '4.3h · Dec 4', tone: 'playtime' },
        ])
        const runs = recapFixture('full').chapters.runs as Chapter<'runs'>
        const oneDayStreak = withOpening(recapFixture('full'), {}, { ...runs, streak: { days: 1, from: '2026-03-01', to: '2026-03-01' } })
        expect(slideOf(oneDayStreak).tiles.map(tile => tile.label)).toEqual(['Days Played', 'Busiest Day', 'An Average Day'])
    })

    it('keeps the first two tiles on a phone', () => {
        const opening = buildStory(recapFixture('full'), storyContext({ layout: 'portrait' })).find(slide => slide.key === 'opening')
        expect(opening?.tiles.map(tile => tile.label)).toEqual(['Days Played', 'Busiest Day'])
    })

    describe('jokes', () => {
        it('starts from the holiday line for a month off between played months', () => {
            expect(slideOf(recapFixture('full-pct')).joke).toBe('April: zero hours. Hope you enjoyed your holiday :)')
            expect(slideOf(recapFixture('caps-only-2023')).joke).toBe('May: zero caps. Hope you enjoyed your holiday :)')
        })

        it('never calls the months before the first or after the last played month a holiday', () => {
            expect(gapMonth([0, 0, 3, 4, 0, 2, 0, 0, 0, 0, 0, 0])).toBe(4)
            expect(gapMonth([0, 0, 3, 4, 5, 2, 0, 0, 0, 0, 0, 0])).toBeNull()
            expect(gapMonth(Array.from({ length: 12 }, () => 0))).toBeNull()
        })

        it('calls a player who showed up most days a habit', () => {
            const calendar = Object.fromEntries(Array.from({ length: 200 }, (_, day) => [new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10), 1]))
            const recap = withOpening(recapFixture('full'), { calendar, days_played: 200, busiest_day: { date: '2026-02-01', hours: 3 } })
            expect(slideOf(recap).joke).toBe("You showed up on 200 of 348 days. This is becoming an addiction :)")
        })

        it('notices a very long day', () => {
            expect(slideOf(recapFixture('full')).joke).toBe('9.4 hours on Aug 15 alone! We hope you hydrated & stretched.')
        })

        it('notices a big caps day in a caps-only year', () => {
            const calendar = { '2023-03-01': 25, '2023-03-02': 3 }
            const recap = withOpening(recapFixture('caps-only-2023'), { calendar, days_played: 2 })
            expect(slideOf(recap).joke).toBe('25 caps on Mar 1 alone. Your keyboard deserves a rest, and so do you :)')
        })

        it('has a line for a short year', () => {
            expect(slideOf(recapFixture('no-archetype')).joke).toBe('3 days on the servers. Short, but they count.')
            const oneDay = withOpening(recapFixture('no-archetype'), { calendar: { '2025-11-30': 0.4 }, days_played: 1, busiest_day: { date: '2025-11-30', hours: 0.4 } })
            expect(slideOf(oneDay).joke).toBe('One day on the servers. Short, but it counts.')
        })

        it('says nothing when no line fits', () => {
            const calendar = { '2026-03-01': 1, '2026-03-02': 2, '2026-04-01': 1, '2026-04-09': 1.5 }
            const recap = withOpening(recapFixture('full'), { calendar, days_played: 4, busiest_day: { date: '2026-03-02', hours: 2 } })
            expect(slideOf(recap).joke).toBeNull()
        })
    })
})
