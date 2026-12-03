import { describe, expect, it } from 'vitest'
import type { PlayerRecap, Standing } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import type { Chapter } from '../storyTypes'
import { runsSlide, type RunsMain } from './runsView'

function withRuns(runs: Partial<Chapter<'runs'>>, base: PlayerRecap = recapFixture('full')): PlayerRecap {
    return { ...base, chapters: { ...base.chapters, runs: { ...base.chapters.runs!, ...runs } } }
}

function withoutRuns(...keys: (keyof Chapter<'runs'>)[]): PlayerRecap {
    const recap = recapFixture('full')
    const runs = { ...recap.chapters.runs! }
    for (const key of keys) delete runs[key]
    return { ...recap, chapters: { ...recap.chapters, runs } }
}

function withoutTime(recap: PlayerRecap): PlayerRecap {
    const { time: _absent, ...chapters } = recap.chapters
    return { ...recap, chapters, summary: { ...recap.summary, hours: undefined } }
}

function main(recap: PlayerRecap): RunsMain {
    return runsSlide(recap, storyContext())!.main as RunsMain
}

function labels(recap: PlayerRecap, layout: 'landscape' | 'portrait' = 'landscape'): string[] {
    return runsSlide(recap, storyContext({ layout }))!.tiles.map(tile => tile.label)
}

function tile(recap: PlayerRecap, label: string): string | undefined {
    return runsSlide(recap, storyContext())!.tiles.find(candidate => candidate.label === label)?.value
}

function joke(recap: PlayerRecap): string | null {
    return runsSlide(recap, storyContext())!.joke
}

describe('runsSlide', () => {
    it('drops out when the recap has no runs chapter', () => {
        const { runs: _absent, ...chapters } = recapFixture('full').chapters
        expect(runsSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })

    it('drops out without a cap', () => {
        expect(runsSlide(withRuns({ caps: 0 }), storyContext())).toBeNull()
    })

    it('is the classic Runs slide with the default duration', () => {
        expect(runsSlide(recapFixture('full'), storyContext())).toMatchObject({ key: 'runs', palette: 'classic', label: 'Runs', durationMs: 10_000 })
    })

    it('leads with the caps and the team share', () => {
        expect(runsSlide(recapFixture('full'), storyContext())!.lede).toEqual([
            { text: '1,734 caps', mark: 'caps' },
            { text: ', and 412 of them with a teammate.' },
        ])
        expect(runsSlide(recapFixture('full-pct'), storyContext())!.lede).toEqual([
            { text: '64 caps', mark: 'caps' },
            { text: ', every one of them solo.' },
        ])
        expect(runsSlide(withRuns({ caps: 1, team: 1 }), storyContext())!.lede).toEqual([
            { text: '1 cap', mark: 'caps' },
            { text: ', and it was with a teammate.' },
        ])
        expect(runsSlide(withRuns({ caps: 5, team: 5 }), storyContext())!.lede[1]).toEqual({ text: ', every one of them with a teammate.' })
    })

    it('shows the hero caps, PBs set and the solo/team split', () => {
        expect(main(recapFixture('full'))).toMatchObject({
            caps: '1,734',
            unitLabel: 'Caps',
            pbsSet: '389 new PBs',
            split: { solo: 1322, team: 412, soloLabel: '1,322', teamLabel: '412' },
        })
        expect(main(withRuns({ caps: 1, team: 0, pbs_set: 1 }))).toMatchObject({ unitLabel: 'Cap', pbsSet: '1 new PB' })
        expect(main(withRuns({ pbs_set: 0 })).pbsSet).toBeNull()
    })

    it.each<[Standing, string | null]>([
        [{ rank: 7, of: 203 }, '#7 of 203 players'],
        [{ rank: 1, of: 1950 }, '#1 of 1,950 players'],
        [{ top_pct: 38 }, 'top 38% of players'],
        [null, null],
    ])('formats the standing %j', (standing, expected) => {
        expect(main(withRuns({ standing })).standing).toBe(expected)
    })

    it('draws the monthly bars with the peak month', () => {
        const months = main(recapFixture('full')).months
        expect(months.map(month => month.label).join('')).toBe('JFMAMJJASOND')
        expect(months.map(month => month.caps)).toEqual([88, 0, 141, 167, 182, 133, 205, 191, 276, 154, 121, 76])
        expect(months.filter(month => month.peak)).toEqual([{ label: 'S', caps: 276, peak: true }])
        expect(main(recapFixture('full')).peak).toEqual({ month: 'Sep', caps: '276' })
    })

    it('marks the first of tied peak months', () => {
        const months = main(withRuns({ months: [5, 9, 9, 0, 0, 0, 0, 0, 0, 0, 0, 0] })).months
        expect(months.filter(month => month.peak).map(month => month.label)).toEqual(['F'])
    })

    it('shows the longest daily streak', () => {
        expect(main(recapFixture('full')).streak).toBe('16-day streak · Sep 1 – Sep 16')
        expect(main(withoutRuns('streak')).streak).toBeNull()
    })

    describe('tiles (priority order)', () => {
        it('lists every candidate in priority order and shows the first four', () => {
            expect(runsSlide(recapFixture('full'), storyContext())!.tiles).toEqual([
                { label: 'Best day', value: '47 caps · Sep 12 · TestBramble', tone: 'caps' },
                { label: 'Most capped', value: '212 caps · TestCascade', tone: 'caps' },
                { label: 'Biggest glow-up', value: '01:36.204 → 01:01.877 · TestHollow' },
                { label: 'Dodges', value: '5,821' },
            ])
        })

        it('keeps the first two on phone', () => {
            expect(labels(recapFixture('full'), 'portrait')).toEqual(['Best day', 'Most capped'])
        })

        it('keeps the first two present on phone without the optional tiles', () => {
            expect(labels(withoutRuns('glow_up', 'dodges'), 'portrait')).toEqual(['Best day', 'Most capped'])
        })

        it('formats a glow-up under a minute as a cap time', () => {
            expect(tile(withRuns({ glow_up: { map: 'CTF-BT-TestQuick', from: 44.12, to: 9.5 } }), 'Biggest glow-up'))
                .toBe('00:44.120 → 00:09.500 · TestQuick')
        })

        it('drops the glow-up cleanly and lets old PBs beaten in', () => {
            expect(labels(withoutRuns('glow_up'))).toEqual(['Best day', 'Most capped', 'Dodges', 'Old PBs beaten'])
            expect(tile(withoutRuns('glow_up'), 'Old PBs beaten')).toBe('74')
        })

        it('drops the dodges cleanly', () => {
            expect(labels(withoutRuns('dodges'))).toEqual(['Best day', 'Most capped', 'Biggest glow-up', 'Old PBs beaten'])
        })

        it('shows zero dodges', () => {
            expect(tile(withRuns({ dodges: 0 }), 'Dodges')).toBe('0')
        })

        it('skips old PBs beaten when none fell', () => {
            expect(labels(recapFixture('full-pct'))).toEqual(['Best day', 'Most capped'])
        })

        it('shows the caps-only year without dodges', () => {
            expect(labels(recapFixture('caps-only-2023'))).toEqual(['Best day', 'Most capped', 'Biggest glow-up', 'Old PBs beaten'])
        })

        it('uses the singular for one cap', () => {
            expect(tile(withRuns({ best_day: { date: '2026-02-03', caps: 1, map: 'CTF-BT-TestOne' } }), 'Best day')).toBe('1 cap · Feb 3 · TestOne')
        })
    })

    describe('joke', () => {
        it("starts with the character-building line, from the time chapter's hours", () => {
            expect(joke(recapFixture('full'))).toBe('Only 28 of your 242 hours ended in a cap. The rest was character building.')
        })

        it("falls back to the summary's hours without a time chapter", () => {
            const recap = withoutTime(recapFixture('full'))
            expect(joke({ ...recap, summary: { ...recap.summary, hours: 300 } }))
                .toBe('Only 28 of your 300 hours ended in a cap. The rest was character building.')
        })

        it('skips the character-building line when the runs took most of the hours', () => {
            expect(joke(withRuns({ run_hours: 200 }))).toBe('5,821 dodges. The floor was never safe.')
        })

        it('skips the character-building line under an hour of runs', () => {
            expect(joke(withRuns({ run_hours: 0.3 }))).toBe('5,821 dodges. The floor was never safe.')
        })

        it('needs a thousand dodges for the dodge line', () => {
            expect(joke(withRuns({ run_hours: 200, dodges: 999 }))).toBeNull()
            expect(joke(withRuns({ run_hours: 200, dodges: 1000 }))).toBe('1,000 dodges. The floor was never safe.')
        })

        it('has a no-glow-up line', () => {
            expect(joke(withRuns({ run_hours: 200, dodges: 10, glow_up: undefined, old_pbs_beaten: 0 })))
                .toBe('No old PB fell this year. You were busy setting 389 new ones.')
        })

        it('keeps the no-glow-up line away from a year with old PBs beaten', () => {
            expect(joke(withRuns({ run_hours: 200, dodges: 10, glow_up: undefined, old_pbs_beaten: 74 })))
                .toBeNull()
        })

        it('has a no-streak line', () => {
            expect(joke(withRuns({ run_hours: 200, dodges: 10, streak: undefined })))
                .toBe('1,734 caps and never two days in a row. Pacing yourself.')
        })

        it('has a caps-only line', () => {
            expect(joke(recapFixture('caps-only-2023'))).toBe('612 caps, and nobody was timing the hours.')
        })

        it('reads the caps-only shape from the unit, not from missing hours', () => {
            expect(joke(withoutTime(withRuns({ run_hours: 200, dodges: 10 })))).toBeNull()
        })

        it('has no line when nothing stands out', () => {
            expect(joke(withRuns({ run_hours: 200, dodges: 10 }))).toBeNull()
        })
    })
})
