import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { buildStory } from '../storyView'
import { storyContext } from '../storyContextFixture'
import type { Chapter, StoryContext } from '../storyTypes'
import { MAPPER_CARDS, leastCappedMap, mapperHeroHours, mapperSlide, type MapperMain } from './mapperView'

type Mapper = Chapter<'mapper'>
type MapperMap = Mapper['maps'][number]

const FULL = recapFixture('full')
const MAPPER = recapFixture('mapper')

function withMapper(mapper: Partial<Mapper>, base: PlayerRecap = MAPPER): PlayerRecap {
    return { ...base, chapters: { ...base.chapters, mapper: { ...(base.chapters.mapper as Mapper), ...mapper } } }
}

function slideOf(recap: PlayerRecap, ctx: Partial<StoryContext> = {}) {
    const slide = mapperSlide(recap, storyContext(ctx))
    if (!slide) throw new Error('expected a mapper slide')
    return { ...slide, main: slide.main as MapperMain }
}

function map(name: string, overrides: Partial<MapperMap> = {}): MapperMap {
    return { map: `CTF-BT-${name}`, released_at: '2026-05-01', difficulty: 4, others_hours: 10, players: 10, caps: 40, ...overrides }
}

const ONE_MAP = withMapper({ players: 12, others_hours: 9.4, released: 1, maps: [map('TestLantern', { players: 12, others_hours: 9.4, caps: 30 })] })

describe('mapperSlide', () => {
    it('drops out when the recap has no mapper chapter or no maps', () => {
        const { mapper: _absent, ...chapters } = FULL.chapters
        expect(mapperSlide({ ...FULL, chapters }, storyContext())).toBeNull()
        expect(mapperSlide(recapFixture('short'), storyContext())).toBeNull()
        expect(mapperSlide(withMapper({ maps: [] }), storyContext())).toBeNull()
    })

    it('is an emerald slide that leads with the players who ran the maps', () => {
        const slide = slideOf(MAPPER)
        expect(slide).toMatchObject({ key: 'mapper', palette: 'emerald', durationMs: 20_000, label: 'Your Maps' })
        expect(slide.lede).toEqual([{ text: '71 players', mark: 'accent' }, { text: ' ran your maps in 2026.' }])
    })

    it('makes the hours others spent the hero', () => {
        expect(slideOf(MAPPER).main).toMatchObject({ hours: '113', caption: 'that other players spent on your 3 maps in 2026.' })
        expect(slideOf(FULL).main.hours).toBe('58.3')
        expect(mapperHeroHours(1234.4)).toBe('1,234')
        expect(mapperHeroHours(4)).toBe('4.0')
    })

    it('draws a card per map, most played first', () => {
        const { cards, more } = slideOf(MAPPER).main
        expect(cards.map(card => card.name)).toEqual(['TestVault', 'TestGrotto', 'TestZephyr'])
        expect(cards[0]).toEqual({
            map: 'CTF-BT-TestVault',
            name: 'TestVault',
            released: 'Feb 14',
            difficulty: '7.8',
            othersHours: '64h',
            players: '39',
            caps: '151',
            wrHolder: { id: '900000000000010011', alias: 'SableKite' },
        })
        expect(cards[2]).toMatchObject({ name: 'TestZephyr', difficulty: null, caps: '0', wrHolder: null })
        expect(more).toBe(0)
    })

    it('shows the year on a map released before the recap year', () => {
        const recap = withMapper({ maps: [map('TestCellar', { released_at: '2024-09-03' })] })
        expect(slideOf(recap).main.cards[0].released).toBe('Sep 3, 2024')
    })

    it('caps the cards at what fits and counts the rest', () => {
        const maps = Array.from({ length: 7 }, (_, index) => map(`TestStack${index}`, { others_hours: 70 - index }))
        const recap = withMapper({ maps })
        for (const layout of ['landscape', 'portrait'] as const) {
            const { cards, more } = slideOf(recap, { layout }).main
            expect(cards).toHaveLength(MAPPER_CARDS[layout])
            expect(cards[0].name).toBe('TestStack0')
            expect(more).toBe(7 - MAPPER_CARDS[layout])
        }
    })

    describe('one map', () => {
        it('says map, not maps', () => {
            const slide = slideOf(ONE_MAP)
            expect(slide.lede).toEqual([{ text: '12 players', mark: 'accent' }, { text: ' ran your map in 2026.' }])
            expect(slide.main.caption).toBe('that other players spent on your map in 2026.')
            expect(slide.main.cards).toHaveLength(1)
        })

        it('leaves out the tiles that compare maps', () => {
            expect(slideOf(ONE_MAP).tiles).toEqual([
                { label: 'Released in 2026', value: '1 map' },
                { label: 'Caps by Others', value: '30', tone: 'caps' },
            ])
        })
    })

    it('still reads when nobody ran the maps yet', () => {
        const recap = withMapper({ players: 0, others_hours: 0, released: 2, maps: [map('TestFresh', { players: 0, others_hours: 0, caps: 0 }), map('TestNewer', { players: 0, others_hours: 0, caps: 0 })] })
        const slide = slideOf(recap)
        expect(slide.lede).toEqual([{ text: 'You put ' }, { text: '2 maps', mark: 'accent' }, { text: ' out there in 2026.' }])
        expect(slide.main.hours).toBe('0.0')
    })

    it('does not call old maps nobody ran new', () => {
        const recap = withMapper({ players: 0, others_hours: 0, released: 0, maps: [map('TestOld', { released_at: '2024-03-02', players: 0, others_hours: 0, caps: 0 }), map('TestOlder', { released_at: '2023-08-19', players: 0, others_hours: 0, caps: 0 })] })
        const slide = slideOf(recap)
        expect(slide.lede).toEqual([{ text: 'Nobody else ran ' }, { text: 'your 2 maps', mark: 'accent' }, { text: ' in 2026.' }])
        expect(slide.joke).toBeNull()
    })

    describe('tiles', () => {
        it('puts released, caps by others, most played and hardest in that order', () => {
            expect(slideOf(MAPPER).tiles).toEqual([
                { label: 'Released in 2026', value: '3 maps' },
                { label: 'Caps by Others', value: '248', tone: 'caps' },
                { label: 'Most Played', value: 'TestVault · 64h', tone: 'playtime' },
                { label: 'Hardest Map', value: 'TestVault · Difficulty 7.8' },
            ])
        })

        it('skips released when nothing came out this year, and hardest without difficulties', () => {
            const maps = (MAPPER.chapters.mapper as Mapper).maps.map(entry => ({ ...entry, difficulty: null }))
            expect(slideOf(withMapper({ released: 0, maps })).tiles.map(tile => tile.label)).toEqual(['Caps by Others', 'Most Played'])
        })

        it('keeps the first two on phone', () => {
            const slide = buildStory(MAPPER, storyContext({ layout: 'portrait' })).find(candidate => candidate.key === 'mapper')
            expect(slide?.tiles.map(tile => tile.label)).toEqual(['Released in 2026', 'Caps by Others'])
        })
    })

    describe('jokes', () => {
        it('finds the map with the fewest caps per player', () => {
            const maps = [map('TestA', { players: 10, caps: 5 }), map('TestB', { players: 20, caps: 2 }), map('TestC', { players: 0, caps: 0 })]
            expect(leastCappedMap(maps)?.map).toBe('CTF-BT-TestB')
            expect(leastCappedMap([map('TestA', { players: 4, caps: 0 }), map('TestB', { players: 9, caps: 0 })])?.map).toBe('CTF-BT-TestB')
            expect(leastCappedMap([map('TestC', { players: 0, caps: 0 })])).toBeNull()
        })

        it('starts from the stingy map', () => {
            expect(slideOf(FULL).joke).toBe('13 players tried TestQuarrel. Only 1 cap throughout the year. Working as intended.')
            const twice = withMapper({ maps: [map('TestKnot', { players: 16, caps: 2 })] })
            expect(slideOf(twice).joke).toBe('16 players tried TestKnot. Only 2 caps throughout the year. Working as intended.')
        })

        it('says when a map let no cap through at all', () => {
            expect(slideOf(MAPPER).joke).toBe('9 players tried TestZephyr. Not one of them capped it all year. Working as intended.')
        })

        it('needs a crowd before calling a map stingy', () => {
            const few = withMapper({ players: 4, others_hours: 3, released: 1, maps: [map('TestNook', { players: 4, caps: 0, others_hours: 3 })] })
            expect(slideOf(few).joke).toBe('One map, 4 players. Quality over quantity.')
        })

        it('says nobody has run them yet', () => {
            const fresh = withMapper({ players: 0, others_hours: 0, maps: [map('TestFresh', { players: 0, caps: 0, others_hours: 0 })] })
            expect(slideOf(fresh).joke).toBe('Nobody has run it yet. Who will be the first?')
            const two = withMapper({ players: 0, others_hours: 0, maps: [map('TestFresh', { players: 0, caps: 0 }), map('TestNewer', { players: 0, caps: 0 })] })
            expect(slideOf(two).joke).toBe('Nobody has run them yet. Who will be the first?')
        })

        it('jokes about a one-map mapper', () => {
            expect(slideOf(ONE_MAP).joke).toBe('One map, 12 players. Quality over quantity.')
        })

        it('jokes about a busy year on the player\'s maps', () => {
            const busy = withMapper({ players: 60, others_hours: 140.2, maps: [map('TestA', { players: 30, caps: 80 }), map('TestB', { players: 30, caps: 90 })] })
            expect(slideOf(busy).joke).toBe("140.2 hours of other people's evenings. You're welcome.")
        })

        it('jokes about old maps still being run', () => {
            const old = withMapper({ players: 20, others_hours: 12, released: 0, maps: [map('TestA', { players: 10, caps: 80 }), map('TestB', { players: 10, caps: 90 })] })
            expect(slideOf(old).joke).toBe('Nothing new in 2026, and they still came back to run your old ones. Maybe 2027?')
        })

        it('has no line otherwise', () => {
            const plain = withMapper({ players: 20, others_hours: 12, released: 2, maps: [map('TestA', { players: 10, caps: 80 }), map('TestB', { players: 10, caps: 90 })] })
            expect(slideOf(plain).joke).toBeNull()
        })
    })

    it('makes a mapper-tier story of the mapper chapter and the summary alone', () => {
        const { archetype: _archetype, ...chapters } = MAPPER.chapters
        const story = buildStory({ ...MAPPER, chapters }, storyContext())
        const keys = story.map(slide => slide.key)
        expect(keys.slice(-2)).toEqual(['mapper', 'summary'])
        expect(keys.filter(key => key !== 'intro')).toEqual(['mapper', 'summary'])
        const mapper = story.find(slide => slide.key === 'mapper')
        expect(mapper?.lede.length).toBeGreaterThan(0)
        expect(mapper?.tiles.length).toBeGreaterThan(0)
        expect(mapper?.joke).not.toBeNull()
    })
})
