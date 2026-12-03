import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { pickJoke } from '../jokes'
import { storyContext } from '../storyContextFixture'
import type { Chapter } from '../storyTypes'
import { buildStory } from '../storyView'
import { CREW_JOKES } from './crewJokes'
import { crewSlide, type CrewMain } from './crewView'

type Crew = Chapter<'crew'>

const FULL = recapFixture('full')
const FULL_CREW = FULL.chapters.crew as Crew

function withCrew(crew: Partial<Crew>, base: PlayerRecap = FULL): PlayerRecap {
    return { ...base, chapters: { ...base.chapters, crew: { ...FULL_CREW, ...crew } } }
}

function mate(n: number, hours: number) {
    return { id: `90000000000009${String(n).padStart(4, '0')}`, alias: `Mate${n}`, hours }
}

function slideOf(recap: PlayerRecap, layout: 'landscape' | 'portrait' = 'landscape') {
    const slide = crewSlide(recap, storyContext({ layout }))
    if (!slide) throw new Error('expected a crew slide')
    return slide as typeof slide & { main: CrewMain }
}

describe('crewSlide', () => {
    it('drops out when the recap has no crew chapter', () => {
        const { crew: _absent, ...chapters } = FULL.chapters
        expect(crewSlide({ ...FULL, chapters }, storyContext())).toBeNull()
    })

    it('drops out when nobody shared a server with the player', () => {
        expect(crewSlide(withCrew({ together: [] }), storyContext())).toBeNull()
    })

    it('builds the rose slide with the lede, label and default duration', () => {
        const slide = slideOf(FULL)
        expect(slide.key).toBe('crew')
        expect(slide.palette).toBe('rose')
        expect(slide.label).toBe('Your crew')
        expect(slide.durationMs).toBe(10_000)
        expect(slide.lede).toEqual([
            { text: 'You shared a server with ' },
            { text: '84 players', mark: 'accent' },
            { text: '.' },
        ])
    })

    it('says player in the singular when the player met one', () => {
        const slide = slideOf(withCrew({ met: 1, together: [mate(1, 2)] }))
        expect(slide.lede[1]).toEqual({ text: '1 player', mark: 'accent' })
    })

    it('puts the top crew member first and the next four as ranked mates', () => {
        const { main } = slideOf(FULL)
        expect(main.top).toEqual({ id: '900000000000010002', alias: 'PebbleDash', hours: '131.4' })
        expect(main.mates).toEqual([
            { id: '900000000000010003', alias: 'MossyGlider', hours: '97.2 h', rank: 2 },
            { id: '900000000000010004', alias: 'QuartzHopper', hours: '74.6 h', rank: 3 },
            { id: '900000000000010005', alias: 'TidalWisp', hours: '52.9 h', rank: 4 },
            { id: '900000000000010006', alias: 'CinderMoth', hours: '40.1 h', rank: 5 },
        ])
    })

    it('keeps at most five people even when the payload carries more', () => {
        const together = [1, 2, 3, 4, 5, 6, 7].map(n => mate(n, 100 - n))
        const { main } = slideOf(withCrew({ together }))
        expect(main.top.alias).toBe('Mate1')
        expect(main.mates.map(m => m.alias)).toEqual(['Mate2', 'Mate3', 'Mate4', 'Mate5'])
    })

    it('handles fewer than five crew members', () => {
        const { main } = slideOf(recapFixture('full-pct'))
        expect(main.top.alias).toBe('OakenSprint')
        expect(main.mates.map(m => m.rank)).toEqual([2])
    })

    it('handles a crew of one', () => {
        const { main } = slideOf(withCrew({ together: [mate(1, 12.25)] }))
        expect(main.top.hours).toBe('12.3')
        expect(main.mates).toEqual([])
    })

    it('carries the together-beats sub-line, and none at zero', () => {
        expect(slideOf(FULL).main.beats).toBe("That's more than 91% of players played all year, on their own.")
        expect(slideOf(withCrew({ together_beats_pct: 0 })).main.beats).toBeNull()
    })

    it('floors the together-beats share, so the claim never overstates it', () => {
        expect(slideOf(withCrew({ together_beats_pct: 91.8 })).main.beats).toBe("That's more than 91% of players played all year, on their own.")
        expect(slideOf(withCrew({ together_beats_pct: 0.6 })).main.beats).toBeNull()
    })

    it('lists the partner tiles before players met, in landscape', () => {
        expect(slideOf(FULL).tiles).toEqual([
            { label: 'Team-run partner · 233 runs', value: 'PebbleDash' },
            { label: 'Next in line · 71 runs', value: 'MossyGlider' },
            { label: 'Players met', value: '84' },
        ])
    })

    it('shows one partner tile when only one partner exists', () => {
        const slide = slideOf(withCrew({ partners: [{ id: '900000000000010002', alias: 'PebbleDash', runs: 1 }] }))
        expect(slide.tiles).toEqual([
            { label: 'Team-run partner · 1 run', value: 'PebbleDash' },
            { label: 'Players met', value: '84' },
        ])
    })

    it('shows only players met without partners', () => {
        expect(slideOf(recapFixture('full-pct')).tiles).toEqual([{ label: 'Players met', value: '11' }])
    })

    it('leaves players met out on phone, as the lede already says it', () => {
        expect(slideOf(FULL, 'portrait').tiles.map(t => t.label)).toEqual(['Team-run partner · 233 runs', 'Next in line · 71 runs'])
        expect(slideOf(recapFixture('full-pct'), 'portrait').tiles).toEqual([])
    })

    it('keeps the partner tiles through buildStory on phone', () => {
        const crew = buildStory(FULL, storyContext({ layout: 'portrait' })).find(slide => slide.key === 'crew')
        expect(crew?.tiles.map(t => t.value)).toEqual(['PebbleDash', 'MossyGlider'])
    })

    it('takes its joke from the crew table', () => {
        expect(slideOf(FULL).joke).toBe(pickJoke(CREW_JOKES, FULL_CREW))
        expect(slideOf(recapFixture('full-pct')).joke).toBeNull()
    })
})

describe('CREW_JOKES', () => {
    const joke = (crew: Partial<Crew>) => pickJoke(CREW_JOKES, { ...FULL_CREW, ...crew })

    it('names a crew of one first', () => {
        expect(joke({ together: [mate(1, 3)], partners: [] })).toBe('A crew of one: Mate1. Small, but loyal.')
    })

    it('notices when the top crew member is also the team-run partner', () => {
        expect(joke({})).toBe('PebbleDash again. Servers or team runs, you two come as a set.')
    })

    it('counts the full days with the top crew member', () => {
        expect(joke({ partners: [] })).toBe('131 hours with PebbleDash. That\'s 5 full days side by side.')
    })

    it('says one full day in the singular', () => {
        expect(joke({ together: [mate(1, 30), mate(2, 4)], partners: [] })).toBe('30 hours with Mate1. That\'s 1 full day side by side.')
    })

    it('falls back to a big guest list', () => {
        expect(joke({ together: [mate(1, 20), mate(2, 4)], partners: [], met: 120 })).toBe('You met 120 players. Someone has to remember all those names.')
    })

    it('has no line for a small, short crew', () => {
        expect(joke({ together: [mate(1, 20), mate(2, 4)], partners: [], met: 40 })).toBeNull()
    })
})
