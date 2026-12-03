import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import type { Chapter } from '../storyTypes'
import { buildStory } from '../storyView'
import { pickJoke } from '../jokes'
import { RIVAL_JOKES, type RivalJokeData } from './rivalJokes'
import { rivalSlide, type RivalMain } from './rivalView'

type Rival = Chapter<'rival'>

const FULL = recapFixture('full')
const FULL_RIVAL = FULL.chapters.rival as Rival

function withRival(rival: Partial<Rival>, base: PlayerRecap = FULL): PlayerRecap {
    return { ...base, chapters: { ...base.chapters, rival: { ...FULL_RIVAL, ...rival } } }
}

function slideOf(recap: PlayerRecap, layout: 'landscape' | 'portrait' = 'landscape') {
    const slide = rivalSlide(recap, storyContext({ layout }))
    if (!slide) throw new Error('expected a rival slide')
    return slide as typeof slide & { main: RivalMain }
}

describe('rivalSlide', () => {
    it('drops out when the recap has no rival chapter', () => {
        const { rival: _absent, ...chapters } = FULL.chapters
        expect(rivalSlide({ ...FULL, chapters }, storyContext())).toBeNull()
    })

    it('drops out of the story without a rival', () => {
        const keys = buildStory(recapFixture('full-pct'), storyContext()).map(slide => slide.key)
        expect(keys).not.toContain('rival')
    })

    it('says time in the singular for a single exchange', () => {
        expect(slideOf(withRival({ took: 1, lost: 0 })).lede[2]).toEqual({ text: ' traded world records 1 time.' })
    })

    it('builds the brand slide with the label, lede and default duration', () => {
        const slide = slideOf(FULL)
        expect(slide.key).toBe('rival')
        expect(slide.palette).toBe('brand')
        expect(slide.label).toBe('Your Rival')
        expect(slide.durationMs).toBe(20_000)
        expect(slide.lede).toEqual([
            { text: 'You and ' },
            { text: 'VelvetComet', mark: 'accent' },
            { text: ' traded world records 16 times.' },
        ])
    })

    it('puts the player against the rival with the score both ways', () => {
        expect(slideOf(FULL).main).toEqual({
            me: { id: '900000000000010001', alias: 'NovaTrail', score: '9', caption: 'taken from them' },
            them: { id: '900000000000010007', alias: 'VelvetComet', score: '7', caption: 'taken from you' },
            maps: [
                { map: 'CTF-BT-TestDrift', prefix: 'CTF-BT', name: 'TestDrift' },
                { map: 'CTF-BT-TestEmber', prefix: 'CTF-BT', name: 'TestEmber' },
                { map: 'CTF-BT-TestCascade', prefix: 'CTF-BT', name: 'TestCascade' },
                { map: 'CTF-BT-TestNimbus', prefix: 'CTF-BT', name: 'TestNimbus' },
            ],
        })
    })

    it('splits map prefixes off and keeps bare names', () => {
        const { main } = slideOf(withRival({ maps: ['CTF-Plain', 'NoPrefix', 'ctf-bt-Lower'] }))
        expect(main.maps).toEqual([
            { map: 'CTF-Plain', prefix: 'CTF', name: 'Plain' },
            { map: 'NoPrefix', prefix: '', name: 'NoPrefix' },
            { map: 'ctf-bt-Lower', prefix: 'ctf-bt', name: 'Lower' },
        ])
    })

    it('shows at most six maps in landscape and four on phone', () => {
        const maps = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `CTF-BT-TestArena${n}`)
        expect(slideOf(withRival({ maps })).main.maps.map(g => g.name)).toEqual(maps.slice(0, 6).map(m => m.slice(7)))
        expect(slideOf(withRival({ maps }), 'portrait').main.maps).toHaveLength(4)
    })

    it('has no maps row when the payload lists none', () => {
        expect(slideOf(withRival({ maps: [] })).main.maps).toEqual([])
    })

    it('shows no fact tiles in either layout', () => {
        expect(slideOf(FULL).tiles).toEqual([])
        expect(slideOf(FULL, 'portrait').tiles).toEqual([])
    })

    it('works in a caps-only year', () => {
        const slide = slideOf(recapFixture('caps-only-2023'))
        expect(slide.main.me.score).toBe('4')
        expect(slide.main.them.score).toBe('3')
        expect(slide.joke).toBe("You lead 4–3. Better step it up in 2024, they'll be back for sure.")
    })

    it('trails with the next year in the line', () => {
        expect(slideOf(withRival({ took: 2, lost: 11 })).joke).toBe("They lead 11–2. I guess there's always 2027.")
        expect(slideOf(withRival({ took: 2, lost: 11 }, { ...FULL, year: 2024 })).joke).toBe("They lead 11–2. I guess there's always 2025.")
    })
})

describe('RIVAL_JOKES', () => {
    const joke = (took: number, lost: number, year = 2026) => {
        const data: RivalJokeData = { ...FULL_RIVAL, took, lost, year }
        return pickJoke(RIVAL_JOKES, data)
    }

    it("starts from the trailing line", () => {
        expect(joke(2, 11)).toBe("They lead 11–2. I guess there's always 2027.")
    })

    it('has its own line when the player leads', () => {
        expect(joke(9, 7)).toBe("You lead 9–7. Better step it up in 2027, they'll be back for sure.")
    })

    it('has its own line for a tie', () => {
        expect(joke(4, 4)).toBe('Dead even at 4–4. Next year settles it.')
    })

    it('has its own line for a clean sweep either way', () => {
        expect(joke(3, 0)).toBe('3–0, and not one taken back. Pure domination.')
        expect(joke(0, 3)).toBe("They lead 3–0. I guess there's always 2027.")
    })

    it('always has a line, since every score leads, trails or ties', () => {
        for (const [took, lost] of [[0, 2], [2, 0], [1, 1], [12, 11], [11, 12]]) {
            expect(joke(took, lost)).not.toBeNull()
        }
    })
})
