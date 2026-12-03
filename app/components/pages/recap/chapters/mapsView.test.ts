import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import type { Chapter } from '../storyTypes'
import { mapsSlide, type MapsMain } from './mapsView'

function withMaps(maps: Partial<Chapter<'maps'>>, base: PlayerRecap = recapFixture('full')): PlayerRecap {
    return { ...base, chapters: { ...base.chapters, maps: { ...base.chapters.maps!, ...maps } } }
}

function withoutMaps(...keys: (keyof Chapter<'maps'>)[]): PlayerRecap {
    const recap = recapFixture('full')
    const maps = { ...recap.chapters.maps! }
    for (const key of keys) delete maps[key]
    return { ...recap, chapters: { ...recap.chapters, maps } }
}

function main(recap: PlayerRecap): MapsMain {
    return mapsSlide(recap, storyContext())!.main as MapsMain
}

function labels(recap: PlayerRecap, layout: 'landscape' | 'portrait' = 'landscape'): string[] {
    return mapsSlide(recap, storyContext({ layout }))!.tiles.map(tile => tile.label)
}

function tile(recap: PlayerRecap, label: string): string | undefined {
    return mapsSlide(recap, storyContext())!.tiles.find(candidate => candidate.label === label)?.value
}

function joke(recap: PlayerRecap): string | null {
    return mapsSlide(recap, storyContext())!.joke
}

describe('mapsSlide', () => {
    it('drops out when the recap has no maps chapter', () => {
        const { maps: _absent, ...chapters } = recapFixture('full').chapters
        expect(mapsSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })

    it('drops out when the chapter has no top map', () => {
        expect(mapsSlide(withMaps({ top: [] }), storyContext())).toBeNull()
    })

    it('is the emerald Top maps slide with the default duration', () => {
        const slide = mapsSlide(recapFixture('full'), storyContext())!
        expect(slide).toMatchObject({ key: 'maps', palette: 'emerald', label: 'Your top maps', durationMs: 10_000 })
    })

    it('leads with the maps played and the most-played map', () => {
        expect(mapsSlide(recapFixture('full'), storyContext())!.lede).toEqual([
            { text: '214 maps, and you kept coming back to ' },
            { text: 'TestCascade', mark: 'accent' },
            { text: '.' },
        ])
    })

    it('shows the top five maps by hours with hours, caps and difficulty', () => {
        expect(main(recapFixture('full')).maps).toEqual([
            { map: 'CTF-BT-TestCascade', prefix: 'CTF-BT', name: 'TestCascade', initials: 'Te', hours: '41.3 h', caps: '212 caps', difficulty: '6.5' },
            { map: 'CTF-BT-TestLantern', prefix: 'CTF-BT', name: 'TestLantern', initials: 'Te', hours: '33.8 h', caps: '187 caps', difficulty: '4.2' },
            { map: 'CTF-BT-TestMarrow', prefix: 'CTF-BT', name: 'TestMarrow', initials: 'Te', hours: '21.4 h', caps: '64 caps', difficulty: '8.1' },
            { map: 'CTF-BT-TestBramble', prefix: 'CTF-BT', name: 'TestBramble', initials: 'Te', hours: '17.9 h', caps: '151 caps', difficulty: null },
            { map: 'CTF-BT-TestFurnace', prefix: 'CTF-BT', name: 'TestFurnace', initials: 'Te', hours: '12.2 h', caps: '98 caps', difficulty: '3' },
        ])
    })

    it('ranks by hours and keeps at most five maps', () => {
        const top = [
            { map: 'CTF-Alpha', hours: 2, caps: 90, difficulty: 1 },
            { map: 'CTF-Beta', hours: 9, caps: 1, difficulty: 1 },
            { map: 'Gamma', hours: 5, caps: 3, difficulty: 1 },
            { map: 'CTF-BT-Delta', hours: 4, caps: 3, difficulty: 1 },
            { map: 'CTF-BT-Epsilon', hours: 3, caps: 3, difficulty: 1 },
            { map: 'CTF-BT-Zeta', hours: 1, caps: 3, difficulty: 1 },
        ]
        expect(main(withMaps({ top })).maps.map(map => map.name)).toEqual(['Beta', 'Gamma', 'Delta', 'Epsilon', 'Alpha'])
        expect(main(withMaps({ top })).maps[1]).toMatchObject({ prefix: '', name: 'Gamma', initials: 'Ga' })
        expect(main(withMaps({ top })).maps[0]).toMatchObject({ prefix: 'CTF', name: 'Beta' })
    })

    it('carries the first-time maps in the maps capped tile', () => {
        expect(tile(withMaps({ first_time: 1 }), 'Maps capped')).toBe('163 of 214 played · 1 first-time')
        expect(tile(withMaps({ first_time: 0 }), 'Maps capped')).toBe('163 of 214 played')
    })

    it('never shows zero hours for a map in an hours year', () => {
        const top = [{ map: 'CTF-BT-TestOnly', hours: 0, caps: 3, difficulty: null }]
        expect(main(withMaps({ top })).maps[0]).toMatchObject({ hours: null, caps: '3 caps' })
    })

    describe('in a caps-only year', () => {
        const capsOnly = recapFixture('caps-only-2023')

        it('ranks the top maps by caps and shows no hours', () => {
            const top = [
                { map: 'CTF-BT-TestFew', hours: 0, caps: 4, difficulty: 2 },
                { map: 'CTF-BT-TestMany', hours: 0, caps: 40, difficulty: 2 },
            ]
            expect(main(withMaps({ top }, capsOnly)).maps.map(map => [map.name, map.hours, map.caps]))
                .toEqual([['TestMany', null, '40 caps'], ['TestFew', null, '4 caps']])
            expect(main(capsOnly).unit).toBe('caps')
        })

        it('leads with the maps capped', () => {
            expect(mapsSlide(capsOnly, storyContext())!.lede).toEqual([
                { text: '74 maps capped, and you kept coming back to ' },
                { text: 'TestEmber', mark: 'accent' },
                { text: '.' },
            ])
        })
    })

    describe('tiles (priority order)', () => {
        it('lists every candidate in priority order and shows the first four', () => {
            expect(mapsSlide(recapFixture('full'), storyContext())!.tiles).toEqual([
                { label: 'Maps capped', value: '163 of 214 played · 58 first-time', tone: 'caps' },
                { label: 'Hardest new conquest', value: 'TestPinnacle · difficulty 9.2 · 7 cappers ever' },
                { label: 'Hardest-earned cap', value: 'TestMarrow · 21.4 h for 6 caps', tone: 'playtime' },
                { label: 'New releases capped', value: '23 of 41 new maps · 56%', tone: 'caps' },
            ])
        })

        it('keeps the first two on phone', () => {
            expect(labels(recapFixture('full'), 'portrait')).toEqual(['Maps capped', 'Hardest new conquest'])
        })

        it('formats the difficulty tile', () => {
            expect(tile(withoutMaps('hardest_new'), 'Difficulty')).toBe('5.3 average · 6 for 58.7 h')
        })

        it.each([
            ['hardest_new', ['Maps capped', 'Hardest-earned cap', 'New releases capped', 'Difficulty']],
            ['hardest_earned', ['Maps capped', 'Hardest new conquest', 'New releases capped', 'Difficulty']],
            ['new_releases', ['Maps capped', 'Hardest new conquest', 'Hardest-earned cap', 'Difficulty']],
            ['difficulty', ['Maps capped', 'Hardest new conquest', 'Hardest-earned cap', 'New releases capped']],
        ] as const)('drops the tile cleanly without %s', (key, expected) => {
            expect(labels(withoutMaps(key))).toEqual(expected)
        })

        it.each([
            ['hardest_new', ['Maps capped', 'Hardest-earned cap']],
            ['hardest_earned', ['Maps capped', 'Hardest new conquest']],
        ] as const)('keeps the first two present on phone without %s', (key, expected) => {
            expect(labels(withoutMaps(key), 'portrait')).toEqual(expected)
        })

        it('shows only maps capped when nothing else is present', () => {
            expect(labels(withoutMaps('hardest_new', 'hardest_earned', 'new_releases', 'difficulty'))).toEqual(['Maps capped'])
        })

        it('shows the capped count alone when no more maps were played', () => {
            expect(tile(recapFixture('caps-only-2023'), 'Maps capped')).toBe('74 · 31 first-time')
            expect(tile(withMaps({ played: 12, capped: 12, first_time: 0 }), 'Maps capped')).toBe('12')
        })

        it('never shows a hardest-earned cap without hours', () => {
            expect(labels(withMaps({ hardest_earned: { map: 'CTF-BT-TestX', hours: 0, caps: 2 } }))).not.toContain('Hardest-earned cap')
        })

        it('uses the singular for one capper and one cap', () => {
            expect(tile(withMaps({ hardest_new: { map: 'CTF-BT-TestSolo', difficulty: 7, cappers_ever: 1, at: '2026-05-01T10:00:00+00:00' } }), 'Hardest new conquest'))
                .toBe('TestSolo · difficulty 7 · 1 capper ever')
            expect(tile(withMaps({ hardest_earned: { map: 'CTF-BT-TestX', hours: 3.5, caps: 1 } }), 'Hardest-earned cap'))
                .toBe('TestX · 3.5 h for 1 cap')
        })

        it('shows caps-only tiles without playtime stats', () => {
            expect(labels(recapFixture('caps-only-2023'))).toEqual(['Maps capped', 'Hardest new conquest', 'New releases capped'])
        })
    })

    describe('joke', () => {
        it('notices every new release capped', () => {
            expect(joke(withMaps({ new_releases: { capped: 12, total: 12 } })))
                .toBe('All 12 new maps of the year, capped. Completionist.')
        })

        it('needs more than one release for the completionist line', () => {
            expect(joke(withMaps({ new_releases: { capped: 1, total: 1 } }))).not.toContain('Completionist')
        })

        it('notices a high average difficulty', () => {
            expect(joke(withMaps({ difficulty: { average: 7.4, most_played: 8, most_played_hours: 20 } })))
                .toBe("Average difficulty 7.4. You don't do easy.")
        })

        it('notices a big hardest-earned cap', () => {
            expect(joke(withMaps({ hardest_earned: { map: 'CTF-BT-TestGrind', hours: 12.5, caps: 2 } })))
                .toBe('12.5 h on TestGrind for 2 caps. Worth every minute.')
        })

        it('falls back to the most-played map in an hours year', () => {
            expect(joke(recapFixture('full'))).toBe('41.3 h on TestCascade. At this point it should pay you rent.')
        })

        it('has a caps-only line', () => {
            expect(joke(recapFixture('caps-only-2023'))).toBe("133 caps on TestEmber alone. Nobody timed it, and that's still a lot.")
        })

        it('has no line for a light year', () => {
            expect(joke(recapFixture('full-pct'))).toBeNull()
        })
    })
})
