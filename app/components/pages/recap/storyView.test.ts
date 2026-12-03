import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PlayerRecap, SlideKey } from '@/app/utils/api'
import { communityRecapFixture, recapFixture, PLAYER_RECAP_FIXTURES } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from './storyContextFixture'
import type { StorySlide } from './storyTypes'

const stubs = vi.hoisted(() => {
    const state = { intro: false, tiles: 0 }
    const slide = (key: string) => ({
        key,
        palette: 'classic',
        durationMs: 10_000,
        label: key,
        lede: [{ text: key }],
        main: undefined as never,
        tiles: Array.from({ length: state.tiles }, (_, index) => ({ label: `${key} ${index + 1}`, value: String(index + 1) })),
        joke: null,
    })
    const chapter = (key: string) => (recap: { chapters: Record<string, unknown> }) => (key in recap.chapters ? slide(key) : null)
    return { state, slide, chapter }
})

vi.mock('./chapters/introView', () => ({ introSlide: () => (stubs.state.intro ? stubs.slide('intro') : null) }))
vi.mock('./chapters/openingView', () => ({ openingSlide: stubs.chapter('opening') }))
vi.mock('./chapters/timeView', () => ({ timeSlide: stubs.chapter('time') }))
vi.mock('./chapters/clockView', () => ({ clockSlide: stubs.chapter('clock') }))
vi.mock('./chapters/mapsView', () => ({ mapsSlide: stubs.chapter('maps') }))
vi.mock('./chapters/runsView', () => ({ runsSlide: stubs.chapter('runs') }))
vi.mock('./chapters/recordsView', () => ({ recordsSlide: stubs.chapter('records') }))
vi.mock('./chapters/nemesisView', () => ({ nemesisSlide: stubs.chapter('nemesis') }))
vi.mock('./chapters/crewView', () => ({ crewSlide: stubs.chapter('crew') }))
vi.mock('./chapters/rivalView', () => ({ rivalSlide: stubs.chapter('rival') }))
vi.mock('./chapters/cupView', () => ({ cupSlide: stubs.chapter('cup') }))
vi.mock('./chapters/clanView', () => ({ clanSlide: stubs.chapter('clan') }))
vi.mock('./chapters/mapperView', () => ({ mapperSlide: stubs.chapter('mapper') }))
vi.mock('./chapters/archetypeView', () => ({ archetypeSlide: stubs.chapter('archetype') }))
vi.mock('./chapters/noteView', () => ({ noteSlide: stubs.chapter('note') }))

const { buildCommunityStory, buildStory } = await import('./storyView')

const L10_ORDER: SlideKey[] = ['intro', 'opening', 'time', 'clock', 'maps', 'runs', 'records', 'nemesis', 'crew', 'rival', 'cup', 'clan', 'mapper', 'archetype', 'note', 'summary']

function keys(slides: StorySlide[]): string[] {
    return slides.map(slide => slide.key)
}

beforeEach(() => {
    stubs.state.intro = false
    stubs.state.tiles = 0
})

describe('buildStory', () => {
    it('puts every chapter in the payload in catalogue order, then the summary', () => {
        stubs.state.intro = true
        expect(keys(buildStory(recapFixture('full'), storyContext()))).toEqual(L10_ORDER)
    })

    it('drops the chapters the payload does not hold', () => {
        expect(keys(buildStory(recapFixture('short'), storyContext()))).toEqual(['time', 'clock', 'summary'])
        expect(keys(buildStory(recapFixture('mapper'), storyContext()))).toEqual(['mapper', 'archetype', 'summary'])
        expect(keys(buildStory(recapFixture('caps-only-2023'), storyContext()))).toEqual(
            ['opening', 'maps', 'runs', 'records', 'nemesis', 'rival', 'archetype', 'summary'],
        )
    })

    it('always ends on the summary, even with no chapter at all', () => {
        const empty: PlayerRecap = { ...recapFixture('short'), chapters: {} }
        const slides = buildStory(empty, storyContext())
        expect(keys(slides)).toEqual(['summary'])
        expect(slides[0].main).toMatchObject({ alias: empty.player.alias, year: empty.year })
        for (const name of Object.keys(PLAYER_RECAP_FIXTURES) as (keyof typeof PLAYER_RECAP_FIXTURES)[]) {
            expect(buildStory(recapFixture(name), storyContext()).at(-1)?.key, name).toBe('summary')
        }
    })

    it('keeps up to four tiles in landscape and the first two in portrait', () => {
        stubs.state.tiles = 5
        const landscape = buildStory(recapFixture('full'), storyContext({ layout: 'landscape' }))
        const portrait = buildStory(recapFixture('full'), storyContext({ layout: 'portrait' }))
        const time = (slides: StorySlide[]) => slides.find(slide => slide.key === 'time')
        expect(time(landscape)?.tiles.map(tile => tile.label)).toEqual(['time 1', 'time 2', 'time 3', 'time 4'])
        expect(time(portrait)?.tiles.map(tile => tile.label)).toEqual(['time 1', 'time 2'])
    })
})

describe('buildCommunityStory', () => {
    it('ends on the community summary', () => {
        const slides = buildCommunityStory(communityRecapFixture('community-2026'), storyContext({ viewer: 'anonymous', hasOwnRecap: false }))
        expect(slides.at(-1)).toMatchObject({ key: 'community-summary', main: { year: 2026 } })
    })
})
