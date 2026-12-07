import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { buildStory } from '../storyView'
import type { Chapter, StoryContext } from '../storyTypes'
import { NEMESIS_JOKES } from './nemesisJokes'
import { nemesisSlide, type NemesisMain } from './nemesisView'

type Nemesis = Chapter<'nemesis'>

const BASE: Nemesis = {
    map: 'CTF-BT-SynthSpire',
    deaths: 1450,
    caps: 10,
    total_deaths: 5210,
    worst: { map: 'CTF-BT-SynthSpire', at: '2026-03-04T23:30:00+00:00', deaths: 201 },
    runners_up: [
        { map: 'CTF-BT-SynthMoor', deaths: 725 },
        { map: 'CTF-BT-SynthQuay', deaths: 290 },
    ],
}

function withNemesis(nemesis: Nemesis | undefined, zone = 'Europe/Berlin'): PlayerRecap {
    const recap = recapFixture('full')
    const { nemesis: _drop, ...chapters } = recap.chapters
    return {
        ...recap,
        time_zone: { name: zone, source: 'saved' },
        chapters: nemesis ? { ...chapters, nemesis } : chapters,
    }
}

function slideOf(nemesis: Nemesis, ctx: Partial<StoryContext> = {}) {
    const slide = nemesisSlide(withNemesis(nemesis), storyContext(ctx))
    if (!slide) throw new Error('expected a nemesis slide')
    return slide
}

function mainOf(nemesis: Nemesis): NemesisMain {
    return slideOf(nemesis).main as NemesisMain
}

function tileLabels(nemesis: Nemesis, ctx: Partial<StoryContext> = {}): string[] {
    return slideOf(nemesis, ctx).tiles.map(tile => tile.label)
}

describe('nemesisSlide', () => {
    it('drops out when the recap has no nemesis chapter', () => {
        expect(nemesisSlide(withNemesis(undefined), storyContext())).toBeNull()
    })

    it('drops out when the nemesis has no deaths', () => {
        expect(nemesisSlide(withNemesis({ ...BASE, deaths: 0 }), storyContext())).toBeNull()
    })

    it('is the red slide with the default duration', () => {
        const slide = slideOf(BASE)
        expect(slide).toMatchObject({ key: 'nemesis', palette: 'red', durationMs: 20_000, label: 'Your Nemesis' })
    })

    it('ledes with the map and how often it killed the player', () => {
        expect(slideOf(BASE).lede).toEqual([
            { text: 'SynthSpire', mark: 'accent' },
            { text: ' killed you 1,450 times.' },
        ])
    })

    it('says once for a single death', () => {
        expect(slideOf({ ...BASE, deaths: 1, runners_up: [] }).lede.map(part => part.text).join('')).toBe('SynthSpire killed you once.')
    })

    it('shows the map with its prefix, the deaths and the caps on it', () => {
        expect(mainOf(BASE)).toMatchObject({
            map: 'CTF-BT-SynthSpire',
            prefix: 'CTF-BT',
            name: 'SynthSpire',
            deaths: '1,450',
            caps: '10 caps on it',
        })
        expect(mainOf({ ...BASE, caps: 1 }).caps).toBe('1 cap on it')
    })

    it('lists the runners-up with their deaths and bar share against the nemesis', () => {
        expect(mainOf(BASE).runnersUp).toEqual([
            { map: 'CTF-BT-SynthMoor', prefix: 'CTF-BT', name: 'SynthMoor', deaths: '725', share: 0.5 },
            { map: 'CTF-BT-SynthQuay', prefix: 'CTF-BT', name: 'SynthQuay', deaths: '290', share: 0.2 },
        ])
        expect(mainOf({ ...BASE, runners_up: [] }).runnersUp).toEqual([])
    })

    it('orders the tiles per cap, worst run, unbeaten map, cup bans, all deaths', () => {
        const slide = slideOf({ ...BASE, cup_bans: 3, unbeaten: { map: 'CTF-BT-SynthDune', hours: 14.2 } })
        expect(slide.tiles).toEqual([
            { label: 'Deaths per Cap', value: '145 deaths' },
            { label: 'Worst Single Run', value: '201 deaths · on SynthSpire (Mar 5)' },
            { label: 'Unbeaten Map', value: 'SynthDune · 14.2h with no cap' },
            { label: 'Cup Bans', value: 'Banned 3 times' },
        ])
    })

    it('drops the unbeaten map tile cleanly when it is absent', () => {
        expect(tileLabels({ ...BASE, cup_bans: 3 })).toEqual(['Deaths per Cap', 'Worst Single Run', 'Cup Bans', 'All Deaths'])
        expect(slideOf(BASE).tiles.at(-1)).toEqual({ label: 'All Deaths', value: '5,210' })
    })

    it('names the map of the worst run, which can differ from the nemesis', () => {
        const elsewhere = { ...BASE, worst: { ...BASE.worst, map: 'CTF-BT-SynthQuay' } }
        expect(slideOf(elsewhere).tiles[1]).toEqual({ label: 'Worst Single Run', value: '201 deaths · on SynthQuay (Mar 5)' })
    })

    it('keeps a decimal when the nemesis averages under one death per cap', () => {
        expect(slideOf({ ...BASE, deaths: 30, caps: 100, runners_up: [] }).tiles[0]).toEqual({ label: 'Deaths per Cap', value: '0.3 deaths' })
        expect(slideOf({ ...BASE, deaths: 30, caps: 30, runners_up: [] }).tiles[0]).toEqual({ label: 'Deaths per Cap', value: '1 death' })
        expect(slideOf({ ...BASE, deaths: 1, caps: 30, runners_up: [] }).tiles[0]).toEqual({ label: 'Deaths per Cap', value: 'under 0.1 deaths' })
    })

    it('leaves out cup bans when the player never banned it', () => {
        expect(tileLabels({ ...BASE, cup_bans: 0 })).not.toContain('Cup Bans')
    })

    it('leaves out per cap when no cap carries a death count', () => {
        expect(tileLabels({ ...BASE, caps: 0 })[0]).toBe('Worst Single Run')
    })

    it('dates the worst run in the recap owner zone', () => {
        const late = { ...BASE, worst: { ...BASE.worst, at: '2026-03-04T21:30:00+00:00' } }
        const recap = withNemesis(late, 'America/Los_Angeles')
        expect(nemesisSlide(recap, storyContext())?.tiles[1].value).toBe('201 deaths · on SynthSpire (Mar 4)')
    })

    it('keeps the first two tiles on phone, with and without the unbeaten map', () => {
        const unbeaten = { ...BASE, unbeaten: { map: 'CTF-BT-SynthDune', hours: 3 } }
        const recap = withNemesis(unbeaten)
        const phone = buildStory(recap, storyContext({ layout: 'portrait' })).find(slide => slide.key === 'nemesis')
        expect(phone?.tiles.map(tile => tile.label)).toEqual(['Deaths per Cap', 'Worst Single Run'])
        const without = buildStory(withNemesis(BASE), storyContext({ layout: 'portrait' })).find(slide => slide.key === 'nemesis')
        expect(without?.tiles.map(tile => tile.label)).toEqual(['Deaths per Cap', 'Worst Single Run'])
    })

    it('brings the unbeaten map onto the phone when per cap drops out', () => {
        const capless = { ...BASE, caps: 0, unbeaten: { map: 'CTF-BT-SynthDune', hours: 3 } }
        const phone = buildStory(withNemesis(capless), storyContext({ layout: 'portrait' })).find(slide => slide.key === 'nemesis')
        expect(phone?.tiles.map(tile => tile.label)).toEqual(['Worst Single Run', 'Unbeaten Map'])
        const without = buildStory(withNemesis({ ...BASE, caps: 0 }), storyContext({ layout: 'portrait' })).find(slide => slide.key === 'nemesis')
        expect(without?.tiles.map(tile => tile.label)).toEqual(['Worst Single Run', 'All Deaths'])
    })

    it('renders the full fixture', () => {
        const slide = nemesisSlide(recapFixture('full'), storyContext())
        expect(slide?.tiles.map(tile => tile.label)).toEqual(['Deaths per Cap', 'Worst Single Run', 'Unbeaten Map', 'Cup Bans'])
    })
})

describe('nemesis jokes', () => {
    it('starts from the hours-rank line', () => {
        expect(slideOf({ ...BASE, hours_rank: 2 }).joke).toBe("It's also your #2 map by hours. You keep going back for more.")
    })

    it('lets a nemesis with few deaths off lightly, before anything else', () => {
        expect(slideOf({ ...BASE, deaths: 12, caps: 3, runners_up: [], hours_rank: 1 }).joke)
            .toBe('Your nemesis only got you 12 times. Barely a rivalry.')
    })

    it('keeps the hours-rank line to a top-three map', () => {
        expect(slideOf({ ...BASE, hours_rank: 3 }).joke).toBe("It's also your #3 map by hours. You keep going back for more.")
        expect(slideOf({ ...BASE, hours_rank: 4 }).joke).toBeNull()
    })

    it('says the unbeaten map is winning when the nemesis is not a top-three map by hours', () => {
        expect(slideOf({ ...BASE, hours_rank: 4, unbeaten: { map: 'CTF-BT-SynthDune', hours: 14.2 } }).joke)
            .toBe("14.2h on SynthDune and you still haven't capped? 1–0 to SynthDune.")
    })

    it('says the unbeaten map is winning when there is no hours rank', () => {
        expect(slideOf({ ...BASE, unbeaten: { map: 'CTF-BT-SynthDune', hours: 14.2 } }).joke)
            .toBe("14.2h on SynthDune and you still haven't capped? 1–0 to SynthDune.")
    })

    it('counts as few deaths up to the threshold and no further', () => {
        expect(slideOf({ ...BASE, deaths: 25, runners_up: [] }).joke).toBe('Your nemesis only got you 25 times. Barely a rivalry.')
        expect(slideOf({ ...BASE, deaths: 26, runners_up: [] }).joke).toBeNull()
    })

    it('keeps cup bans to the tile and out of the joke', () => {
        expect(slideOf({ ...BASE, cup_bans: 4 }).joke).toBeNull()
    })

    it('has no line when nothing applies', () => {
        expect(slideOf(BASE).joke).toBeNull()
    })

    it('never mentions bans or quitting', () => {
        const lines = NEMESIS_JOKES.map(joke => joke.line({
            ...BASE,
            deaths: 12,
            hours_rank: 1,
            cup_bans: 2,
            unbeaten: { map: 'CTF-BT-SynthDune', hours: 2 },
        }))
        for (const line of lines) expect(line).not.toMatch(/\b(quit|gave up|give up|ban)/i)
    })
})
