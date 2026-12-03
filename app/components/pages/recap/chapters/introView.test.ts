import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { buildStory } from '../storyView'
import { storyContext } from '../storyContextFixture'
import { introSlide, isIntroDay } from './introView'

describe('introSlide', () => {
    it('shows no gift box outside December', () => {
        expect(introSlide(recapFixture('full'), storyContext({ today: '2027-03-14' }))).toBeNull()
    })

    it('unwraps the newest live year in the viewer\'s December, for the recap\'s player', () => {
        const recap = recapFixture('full')
        const slide = introSlide(recap, storyContext({ today: '2026-12-20', newestLiveYear: 2026 }))
        expect(slide).toMatchObject({
            key: 'intro',
            palette: 'classic',
            durationMs: null,
            label: 'UTBT Recap',
            lede: [],
            tiles: [],
            joke: null,
            main: { year: 2026, player: { id: recap.player.id, alias: recap.player.alias } },
        })
    })

    it('shows from the first to the last day of December only', () => {
        const recap = recapFixture('full')
        expect(introSlide(recap, storyContext({ today: '2026-12-01' }))).not.toBeNull()
        expect(introSlide(recap, storyContext({ today: '2026-12-31' }))).not.toBeNull()
        expect(introSlide(recap, storyContext({ today: '2026-11-30' }))).toBeNull()
        expect(introSlide(recap, storyContext({ today: '2027-01-01' }))).toBeNull()
    })

    it('stays away in November', () => {
        expect(introSlide(recapFixture('full'), storyContext({ today: '2026-11-20' }))).toBeNull()
    })

    it('stays away from an older year, even in December', () => {
        const older = recapFixture('no-archetype')
        expect(introSlide(older, storyContext({ today: '2026-12-20', newestLiveYear: 2026 }))).toBeNull()
        expect(introSlide(recapFixture('caps-only-2023'), storyContext({ today: '2026-12-20' }))).toBeNull()
    })

    it('reads December of the newest live year in a later December too', () => {
        const recap = { ...recapFixture('full'), year: 2027 }
        expect(introSlide(recap, storyContext({ today: '2027-12-05', newestLiveYear: 2027 }))).not.toBeNull()
        expect(introSlide(recapFixture('full'), storyContext({ today: '2027-12-05', newestLiveYear: 2027 }))).toBeNull()
    })

    it('opens the story and never auto-advances', () => {
        const slides = buildStory(recapFixture('full'), storyContext({ today: '2026-12-20' }))
        expect(slides[0].key).toBe('intro')
        expect(slides[0].durationMs).toBeNull()
        expect(buildStory(recapFixture('full'), storyContext({ today: '2026-11-20' }))[0].key).not.toBe('intro')
    })

    it('decides the intro day from the date alone', () => {
        expect(isIntroDay('2026-12-20', 2026, 2026)).toBe(true)
        expect(isIntroDay('2026-10-20', 2026, 2026)).toBe(false)
        expect(isIntroDay('2026-12-20', 2025, 2026)).toBe(false)
    })
})
