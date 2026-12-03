import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import type { StoryContext } from '../storyTypes'
import { summaryCardFile, summarySlide, type SummaryMain } from './summaryView'

function main(recap: PlayerRecap, ctx: Partial<StoryContext> = {}): SummaryMain {
    return summarySlide(recap, storyContext(ctx)).main as SummaryMain
}

function lede(recap: PlayerRecap, ctx: Partial<StoryContext> = {}): string {
    return summarySlide(recap, storyContext(ctx)).lede.map(part => part.text).join('')
}

describe('summarySlide', () => {
    it('is there even when every chapter dropped out', () => {
        const slide = summarySlide({ ...recapFixture('short'), chapters: {} }, storyContext())
        expect(slide.key).toBe('summary')
        expect(slide.durationMs).toBeNull()
        expect(slide.palette).toBe('brand')
    })

    it('never auto-advances and has no tiles or joke, in any layout', () => {
        for (const layout of ['landscape', 'portrait'] as const) {
            const slide = summarySlide(recapFixture('full'), storyContext({ layout }))
            expect(slide.durationMs).toBeNull()
            expect(slide.tiles).toEqual([])
            expect(slide.joke).toBeNull()
            expect(slide.label).toBe('UTBT Recap 2026')
        }
    })

    it('shows the server-drawn story and square cards of the payload', () => {
        const recap = recapFixture('full')
        expect(main(recap).cards).toEqual({ story: recap.cards.story, square: recap.cards.square })
    })

    it('names the saved images after the year, the player and the format', () => {
        const recap = recapFixture('full')
        expect(main(recap).files).toEqual({
            story: 'utbt-recap-2026-novatrail-story.png',
            square: 'utbt-recap-2026-novatrail-square.png',
        })
    })

    it('builds the copy link from the site origin and the player route', () => {
        const recap = recapFixture('full')
        expect(main(recap).link).toBe('https://utbt.net/recap/2026/900000000000010001')
        expect(main(recapFixture('caps-only-2023')).link).toBe('https://utbt.net/recap/2023/900000000000010034')
    })

    it('addresses the player as "you" on their own recap and by alias on anyone else\'s', () => {
        const recap = recapFixture('full')
        expect(lede(recap, { viewer: 'self' })).toBe('That was your 2026, NovaTrail.')
        expect(lede(recap, { viewer: 'other' })).toBe("That was NovaTrail's 2026.")
        expect(lede(recap, { viewer: 'anonymous', hasOwnRecap: false })).toBe("That was NovaTrail's 2026.")
        const year = summarySlide(recap, storyContext()).lede.find(part => part.mark === 'accent')
        expect(year?.text).toBe('2026')
    })
})

describe('summarySlide call to action', () => {
    const recap = recapFixture('full-pct')

    it('offers the player nothing to go to on their own recap', () => {
        expect(main(recap, { viewer: 'self' }).cta).toBeNull()
    })

    it('sends a signed-in viewer with a recap that year to their own', () => {
        expect(main(recap, { viewer: 'other', hasOwnRecap: true }).cta).toEqual({ kind: 'own', label: 'See Your Own Recap' })
    })

    it('sends a signed-in viewer without a recap that year to the community story', () => {
        expect(main(recap, { viewer: 'other', hasOwnRecap: false }).cta).toEqual({ kind: 'community', label: 'See the Community Recap' })
    })

    it('asks an anonymous visitor to log in', () => {
        expect(main(recap, { viewer: 'anonymous', hasOwnRecap: false }).cta).toEqual({ kind: 'login', label: 'Log In to See Yours' })
    })
})

describe('summarySlide extras for the recap\'s player', () => {
    it('shows the bare view count and the current hide setting to the player only', () => {
        expect(main(recapFixture('full'), { viewer: 'self' }).self).toEqual({ views: 'Viewed 37 times', hidden: false })
        expect(main(recapFixture('full'), { viewer: 'other' }).self).toBeNull()
        expect(main(recapFixture('full'), { viewer: 'anonymous', hasOwnRecap: false }).self).toBeNull()
    })

    it('starts the hide toggle on when the recap is hidden', () => {
        expect(main(recapFixture('hidden-self'), { viewer: 'self' }).self?.hidden).toBe(true)
    })

    it('hides the view count when it is zero or absent', () => {
        expect(main(recapFixture('hidden-self'), { viewer: 'self' }).self?.views).toBeNull()
        const unknown = { ...recapFixture('full'), viewer: { is_owner: true } }
        expect(main(unknown, { viewer: 'self' }).self).toEqual({ views: null, hidden: false })
    })

    it('counts a single view in the singular and big counts with separators', () => {
        const once = { ...recapFixture('full'), viewer: { is_owner: true, views: 1, hidden: false } }
        const many = { ...recapFixture('full'), viewer: { is_owner: true, views: 12_480, hidden: false } }
        expect(main(once).self?.views).toBe('Viewed 1 time')
        expect(main(many).self?.views).toBe('Viewed 12,480 times')
    })
})

describe('summarySlide year switcher', () => {
    it('lists every year of the recap, newest first, with the open one marked', () => {
        expect(main(recapFixture('full')).years).toEqual([
            { year: 2026, current: true },
            { year: 2025, current: false },
            { year: 2024, current: false },
            { year: 2023, current: false },
        ])
    })

    it('marks an earlier year when that year is open', () => {
        expect(main(recapFixture('caps-only-2023')).years).toEqual([
            { year: 2024, current: false },
            { year: 2023, current: true },
            { year: 2022, current: false },
        ])
    })

    it('has nothing to switch to when the recap has a single year', () => {
        expect(main(recapFixture('short')).years).toEqual([])
    })

    it('ignores duplicates and always keeps the open year', () => {
        const odd = { ...recapFixture('full'), years: [2024, 2024, 2025] }
        expect(main(odd).years).toEqual([
            { year: 2026, current: true },
            { year: 2025, current: false },
            { year: 2024, current: false },
        ])
    })

    it('is the same for the player and for anyone else', () => {
        const recap = recapFixture('full')
        expect(main(recap, { viewer: 'other' }).years).toEqual(main(recap, { viewer: 'self' }).years)
    })
})

describe('summaryCardFile', () => {
    it('slugs the alias and falls back to "player" when nothing is left, as the card route names it', () => {
        expect(summaryCardFile(2025, 'Ünder Score_X!', 'square')).toBe('utbt-recap-2025-under-score-x-square.png')
        expect(summaryCardFile(2026, '★★★', 'story')).toBe('utbt-recap-2026-player-story.png')
    })

    it('cuts the slug at 40 characters without leaving a trailing dash', () => {
        expect(summaryCardFile(2026, `${'a'.repeat(39)} tail`, 'story')).toBe(`utbt-recap-2026-${'a'.repeat(39)}-story.png`)
        expect(summaryCardFile(2026, 'b'.repeat(60), 'square')).toBe(`utbt-recap-2026-${'b'.repeat(40)}-square.png`)
    })
})
