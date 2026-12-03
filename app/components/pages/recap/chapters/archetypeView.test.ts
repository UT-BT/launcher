import { describe, expect, it } from 'vitest'
import type { ArchetypeKey, PlayerRecap, PlayerRecapChapters } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import type { Chapter } from '../storyTypes'
import { buildStory } from '../storyView'
import { ARCHETYPE_ROASTS, roastFor } from './archetypeJokes'
import { archetypeSlide, type ArchetypeMain } from './archetypeView'

const FULL = recapFixture('full')

type Archetype = Chapter<'archetype'>

function as(key: ArchetypeKey, base: PlayerRecap = FULL): PlayerRecap {
    const traits = base.chapters.archetype?.traits ?? []
    return { ...base, chapters: { ...base.chapters, archetype: { key, traits } } }
}

function without(recap: PlayerRecap, ...keys: (keyof PlayerRecapChapters)[]): PlayerRecap {
    const chapters = { ...recap.chapters }
    for (const key of keys) delete chapters[key]
    return { ...recap, chapters }
}

function withChapter<K extends keyof PlayerRecapChapters>(recap: PlayerRecap, key: K, patch: Partial<Chapter<K>>): PlayerRecap {
    return { ...recap, chapters: { ...recap.chapters, [key]: { ...recap.chapters[key], ...patch } } }
}

function slideOf(recap: PlayerRecap) {
    const slide = archetypeSlide(recap, storyContext())
    if (!slide) throw new Error('expected an archetype slide')
    return slide as typeof slide & { main: ArchetypeMain }
}

function roast(key: ArchetypeKey, recap: PlayerRecap = FULL): string {
    return slideOf(as(key, recap)).main.roast
}

function withTraits(traits: Archetype['traits']): PlayerRecap {
    return { ...FULL, chapters: { ...FULL.chapters, archetype: { key: 'grinder', traits } } }
}

describe('archetypeSlide', () => {
    it('drops out when the recap has no archetype chapter', () => {
        const { archetype: _absent, ...chapters } = recapFixture('full').chapters
        expect(archetypeSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })

    it('drops out of the story for a player with no archetype', () => {
        const keys = buildStory(recapFixture('no-archetype'), storyContext()).map(slide => slide.key)
        expect(keys).not.toContain('archetype')
    })

    it('builds the amethyst slide with its label, default duration, no lede, no tiles and no extra joke', () => {
        const slide = slideOf(FULL)
        expect(slide.key).toBe('archetype')
        expect(slide.palette).toBe('amethyst')
        expect(slide.label).toBe('Your player type')
        expect(slide.durationMs).toBe(10_000)
        expect(slide.lede).toEqual([])
        expect(slide.tiles).toEqual([])
        expect(slide.joke).toBeNull()
    })

    it('names the archetype and carries its key for the badge', () => {
        const { main } = slideOf(as('social_butterfly'))
        expect(main.archetype).toBe('social_butterfly')
        expect(main.name).toBe('The Social Butterfly')
    })

    it('shows the top three traits with their top percent and bar share', () => {
        expect(slideOf(FULL).main.traits).toEqual([
            { key: 'grinder', name: 'Grinder', topPct: 'Top 2%', share: 0.98 },
            { key: 'record_hunter', name: 'Record Hunter', topPct: 'Top 4%', share: 0.96 },
            { key: 'social_butterfly', name: 'Social Butterfly', topPct: 'Top 9%', share: 0.91 },
        ])
    })

    it('orders the trait bars strongest first, whatever order the payload sends', () => {
        const { main } = slideOf(recapFixture('hidden-self'))
        expect(main.traits.map(trait => [trait.name, trait.topPct])).toEqual([
            ['Weekend Warrior', 'Top 6%'],
            ['Grinder', 'Top 8%'],
            ['Glow-Up', 'Top 11%'],
        ])
    })

    it('keeps at most three bars and keeps payload order on ties', () => {
        const { main } = slideOf(withTraits([
            { key: 'explorer', top_pct: 20 },
            { key: 'night_owl', top_pct: 5 },
            { key: 'specialist', top_pct: 20 },
            { key: 'team_player', top_pct: 30 },
        ]))
        expect(main.traits.map(trait => trait.key)).toEqual(['night_owl', 'explorer', 'specialist'])
    })

    it('shows fewer bars, or none, when the payload carries fewer traits', () => {
        expect(slideOf(recapFixture('cup-crew')).main.traits.map(trait => trait.name)).toEqual(['Team Player', 'Weekend Warrior'])
        expect(slideOf(recapFixture('mapper')).main.traits).toEqual([])
    })

    it('takes the roast from the archetype roast table', () => {
        expect(slideOf(FULL).main.roast).toBe(roastFor(FULL, 'grinder'))
    })
})

describe('archetype roasts with full data', () => {
    it.each<[ArchetypeKey, string]>([
        ['grinder', '242 hours over 141 days. The servers should start charging you rent.'],
        ['record_hunter', "90 world records this year. You don't play maps, you collect them."],
        ['explorer', '163 maps capped, 58 of them for the first time. The map list is your to-do list.'],
        ['specialist', '40% of your hours went to just 3 maps. You could run TestCascade with your eyes closed.'],
        ['night_owl', '5% of your hours after midnight, and your busiest hour was 20:00. Who needs sleep?'],
        ['social_butterfly', 'You came for the runs and stayed for the company: 84 people shared a server with you, and 131 of your hours were with PebbleDash.'],
        ['team_player', '412 team caps out of 1,734. Why cap alone when you can cap together?'],
        ['architect', '46 players spent 58 hours on your maps. You build the playground; everyone else just plays in it.'],
        ['glow_up', '74 old personal bests beaten, and TestHollow went from 01:36.204 to 01:01.877. Past you never stood a chance.'],
        ['weekend_warrior', '35% of your hours landed on a Saturday or Sunday. Weekdays are for resting up.'],
    ])('%s', (key, line) => {
        expect(roast(key)).toBe(line)
    })

    it('covers all ten archetypes', () => {
        expect(Object.keys(ARCHETYPE_ROASTS)).toHaveLength(10)
    })
})

describe('archetype roasts with their field missing', () => {
    it.each<[ArchetypeKey, PlayerRecap, string]>([
        ['grinder', without(FULL, 'time'), 'You logged on, and then you kept logging on.'],
        ['grinder', without(FULL, 'opening'), 'You logged on, and then you kept logging on.'],
        ['record_hunter', without(FULL, 'records'), "You don't play maps, you collect them."],
        ['explorer', without(FULL, 'maps'), 'The map list is your to-do list.'],
        ['specialist', without(FULL, 'maps'), 'You found your maps, and you stayed.'],
        ['specialist', without(FULL, 'time'), 'You found your maps, and you stayed.'],
        ['night_owl', without(FULL, 'clock'), 'Your best runs happen while the rest of the world sleeps.'],
        ['social_butterfly', without(FULL, 'crew'), 'You came for the runs and stayed for the company.'],
        ['team_player', without(FULL, 'runs'), 'Why cap alone when you can cap together?'],
        ['architect', without(FULL, 'mapper'), 'You build the playground; everyone else just plays in it.'],
        ['glow_up', without(FULL, 'runs'), 'Past you never stood a chance.'],
        ['weekend_warrior', without(FULL, 'clock'), 'Weekdays are for resting up.'],
    ])('%s falls back to a plain line', (key, recap, line) => {
        expect(roast(key, recap)).toBe(line)
    })

    it('uses no number in any plain line', () => {
        for (const { plain } of Object.values(ARCHETYPE_ROASTS)) expect(plain).not.toMatch(/\d/)
    })
})

describe('archetype roasts with partial data', () => {
    it('says the explorer capped maps without first-time maps', () => {
        expect(roast('explorer', withChapter(FULL, 'maps', { first_time: 0 }))).toBe('163 maps capped. The map list is your to-do list.')
    })

    it('falls back for an explorer with no maps capped', () => {
        expect(roast('explorer', withChapter(FULL, 'maps', { capped: 0, first_time: 0 }))).toBe('The map list is your to-do list.')
    })

    it('says one world record in the singular, and falls back at zero', () => {
        expect(roast('record_hunter', withChapter(FULL, 'records', { solo: 1, team: 0 }))).toBe("1 world record this year. You don't play maps, you collect them.")
        expect(roast('record_hunter', withChapter(FULL, 'records', { solo: 0, team: 0 }))).toBe("You don't play maps, you collect them.")
    })

    it('says one map for a specialist with a single map with hours', () => {
        const maps = FULL.chapters.maps!
        const recap = withChapter(FULL, 'maps', { top: [maps.top[0], ...maps.top.slice(1).map(entry => ({ ...entry, hours: 0 }))] })
        expect(roast('specialist', recap)).toBe('17% of your hours went to one map. You could run TestCascade with your eyes closed.')
    })

    it('meets the social butterfly crowd without a top crew member', () => {
        expect(roast('social_butterfly', withChapter(FULL, 'crew', { together: [] })))
            .toBe('You came for the runs and stayed for the company: 84 people shared a server with you.')
        expect(roast('social_butterfly', withChapter(FULL, 'crew', { met: 1, together: [] })))
            .toBe('You came for the runs and stayed for the company: 1 person shared a server with you.')
    })

    it('falls back for a social butterfly who met nobody', () => {
        expect(roast('social_butterfly', withChapter(FULL, 'crew', { met: 0, together: [] }))).toBe('You came for the runs and stayed for the company.')
    })

    it('falls back for a team player with no team caps', () => {
        expect(roast('team_player', withChapter(FULL, 'runs', { team: 0 }))).toBe('Why cap alone when you can cap together?')
    })

    it('falls back for an architect nobody played yet', () => {
        expect(roast('architect', withChapter(FULL, 'mapper', { players: 0, others_hours: 0 }))).toBe('You build the playground; everyone else just plays in it.')
    })

    it('counts the glow-up old PBs without a glow-up map, and the map without old PBs', () => {
        expect(roast('glow_up', withChapter(FULL, 'runs', { glow_up: undefined }))).toBe('74 old personal bests beaten. Past you never stood a chance.')
        expect(roast('glow_up', withChapter(FULL, 'runs', { old_pbs_beaten: 0 }))).toBe('TestHollow went from 01:36.204 to 01:01.877. Past you never stood a chance.')
        expect(roast('glow_up', withChapter(FULL, 'runs', { glow_up: undefined, old_pbs_beaten: 0 }))).toBe('Past you never stood a chance.')
    })

    it('falls back when a night or weekend share rounds to nothing', () => {
        expect(roast('night_owl', withChapter(FULL, 'clock', { night_share: 0.001 }))).toBe('Your best runs happen while the rest of the world sleeps.')
        expect(roast('weekend_warrior', withChapter(FULL, 'clock', { weekend_share: 0 }))).toBe('Weekdays are for resting up.')
    })
})
