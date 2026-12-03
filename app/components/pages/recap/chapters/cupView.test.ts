import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { buildStory } from '../storyView'
import { cupSlide } from './cupView'

type Cup = NonNullable<PlayerRecap['chapters']['cup']>

function withCup(cup: Cup, base = recapFixture('full')): PlayerRecap {
    return { ...base, chapters: { ...base.chapters, cup } }
}

function fullCup(): Cup {
    return recapFixture('full').chapters.cup!
}

describe('cupSlide', () => {
    it('drops out when the recap has no cup chapter', () => {
        const { cup: _absent, ...chapters } = recapFixture('full').chapters
        expect(cupSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })

    describe('player, silver one map from gold', () => {
        const slide = cupSlide(recapFixture('full'), storyContext())!

        it('opens with "Silver. One game from gold." on the silver palette, as a dense slide', () => {
            expect(slide.key).toBe('cup')
            expect(slide.palette).toBe('silver')
            expect(slide.label).toBe('Test Cup 2026')
            expect(slide.lede).toEqual([{ text: 'Silver.', mark: 'accent' }, { text: ' One game from gold.' }])
            expect(slide.durationMs).toBe(28_000)
        })

        it('shows the medal, the team and its members', () => {
            expect(slide.main).toMatchObject({
                variant: 'player',
                medal: 'silver',
                title: 'Silver Medalists',
                team: {
                    name: 'Velvet Thunder',
                    members: [
                        { id: '900000000000010001', alias: 'NovaTrail' },
                        { id: '900000000000010002', alias: 'PebbleDash' },
                    ],
                },
            })
        })

        it('steps through the group finish and every round, with the lost final scored', () => {
            expect(slide.main).toMatchObject({
                steps: [
                    { round: 'Group B', title: '1st Place', score: '12/12 maps', lost: false },
                    { round: 'Quarter-final', title: 'Granite Owls', score: '3–0', lost: false },
                    { round: 'Semi-final', title: 'Paper Lanterns', score: '3–1', lost: false },
                    { round: 'Final', title: 'Quiet Storm', score: '2–3', lost: true },
                ],
            })
        })

        it('carries the maps and caps record into the main block', () => {
            expect(slide.main).toMatchObject({ record: ['Maps 21–1–7', 'Caps 318–241'] })
        })
    })

    describe('tiles', () => {
        it('lists matches, signature pick, the most vetoed map and cup records, in that order, and leaves the predictor facts to the main block', () => {
            expect(cupSlide(recapFixture('full'), storyContext())!.tiles).toEqual([
                { label: 'Matches', value: '6–1' },
                { label: 'Signature Pick', value: 'TestCascade' },
                { label: 'Vetoed the Most', value: 'TestMarrow' },
                { label: 'Cup Records', value: '3', tone: 'records' },
            ])
        })

        it('keeps the first 4 in landscape and the first 2 on phone', () => {
            const cupOf = (layout: 'landscape' | 'portrait') => buildStory(recapFixture('full'), storyContext({ layout }))
                .find(slide => slide.key === 'cup')!
            expect(cupOf('landscape').tiles.map(tile => tile.label))
                .toEqual(['Matches', 'Signature Pick', 'Vetoed the Most', 'Cup Records'])
            expect(cupOf('portrait').tiles.map(tile => tile.label)).toEqual(['Matches', 'Signature Pick'])
        })

        it('skips an absent tile and shows draws in the match record', () => {
            const { signature: _s, records_held: _r, ...cup } = fullCup()
            const slide = cupSlide(withCup({ ...cup, record: { ...cup.record!, matches: { w: 4, d: 1, l: 2 } } }), storyContext())!
            expect(slide.tiles.map(tile => `${tile.label}: ${tile.value}`)).toEqual([
                'Matches: 4–1–2',
                'Vetoed the Most: TestMarrow',
            ])
        })
    })

    describe('player, other finishes', () => {
        it('opens a gold run with "Gold." and the champions title', () => {
            const slide = cupSlide(withCup({ ...fullCup(), medal: 'gold', one_map_from_gold: undefined }), storyContext())!
            expect(slide.lede).toEqual([{ text: 'Gold.', mark: 'accent' }, { text: ' Champions of the Test Cup 2026.' }])
            expect(slide.main).toMatchObject({ variant: 'player', medal: 'gold', title: 'Champions' })
        })

        it('reads a silver without the one-map final as runners-up', () => {
            const slide = cupSlide(withCup({ ...fullCup(), one_map_from_gold: undefined }), storyContext())!
            expect(slide.lede).toEqual([{ text: 'Silver.', mark: 'accent' }, { text: ' Runners-up at the Test Cup 2026.' }])
        })

        it('opens a bronze run with "Bronze."', () => {
            const slide = cupSlide(withCup({ ...fullCup(), medal: 'bronze', one_map_from_gold: undefined }), storyContext())!
            expect(slide.lede).toEqual([{ text: 'Bronze.', mark: 'accent' }, { text: ' On the podium at the Test Cup 2026.' }])
        })

        it('names the furthest round for a team without a medal, keeping the lost round on the path', () => {
            const slide = cupSlide(recapFixture('cup-unplaced'), storyContext())!
            expect(slide.lede).toEqual([{ text: 'Copper Kettles', mark: 'accent' }, { text: ' reached the Quarter-final.' }])
            expect(slide.main).toMatchObject({
                variant: 'player',
                medal: null,
                title: 'Cup run',
                steps: [
                    { round: 'Group D', title: '2nd Place', score: '6/9 maps', lost: false },
                    { round: 'Quarter-final', title: 'Granite Owls', score: '1–3', lost: true },
                ],
                predictions: null,
            })
            expect(slide.tiles.map(tile => tile.label)).toEqual(['Matches', 'Vetoed the Most'])
        })

        it('reads a groups exit as having played the cup', () => {
            const cup: Cup = { ...recapFixture('cup-unplaced').chapters.cup!, path: [{ label: 'Group D', finish: '3rd' }] }
            const slide = cupSlide(withCup(cup), storyContext())!
            expect(slide.lede).toEqual([{ text: 'Copper Kettles', mark: 'accent' }, { text: ' played the Test Cup 2026.' }])
            expect(slide.main).toMatchObject({ steps: [{ round: 'Group D', title: '3rd Place', score: '6/9 maps', lost: false }] })
        })

        it('names the semi-final, not the lost third-place match, for a fourth-placed team', () => {
            const cup: Cup = {
                ...recapFixture('cup-unplaced').chapters.cup!,
                path: [
                    { label: 'Group D', finish: '1st' },
                    { label: 'Semi-Finals', opponent: 'Granite Owls', score: [1, 3] },
                    { label: 'Third Place', opponent: 'Paper Lanterns', score: [2, 3] },
                ],
            }
            const slide = cupSlide(withCup(cup), storyContext())!
            expect(slide.lede).toEqual([{ text: 'Copper Kettles', mark: 'accent' }, { text: ' reached the Semi-Finals.' }])
            expect(slide.main).toMatchObject({ steps: [{}, {}, { round: 'Third Place', title: 'Paper Lanterns', score: '2–3', lost: true }] })
        })

        it('leaves the title out of a group step without a finish', () => {
            const cup: Cup = { ...fullCup(), path: [{ label: 'Group B' }] }
            expect(cupSlide(withCup(cup), storyContext())!.main)
                .toMatchObject({ steps: [{ round: 'Group B', title: null, score: '12/12 maps', lost: false }] })
        })

        it('shows a Swiss finish as the stage record', () => {
            const cup: Cup = { ...fullCup(), path: [{ label: 'Playoff Stage', finish: '3-1' }], group_maps: undefined }
            expect(cupSlide(withCup(cup), storyContext())!.main)
                .toMatchObject({ steps: [{ round: 'Playoff Stage', title: 'Went 3–1', score: null, lost: false }] })
        })

        it('gives a player who also bet the predictor facts', () => {
            expect(cupSlide(recapFixture('full'), storyContext())!.main).toMatchObject({
                predictions: {
                    bets: '19 bets',
                    bestCall: { label: 'Quiet Storm to win the final', payout: '640 coins' },
                    standing: '#6 of 72',
                    line: '19 bets · #6 of 72 on the Leaderboard · Best Prediction: Quiet Storm to win the final, paid 640 coins',
                },
            })
        })

        it('reads one bet in the singular and drops the missing facts from the line', () => {
            const cup: Cup = { ...fullCup(), predictions: { bets: 1, standing: null } }
            expect(cupSlide(withCup(cup), storyContext())!.main)
                .toMatchObject({ predictions: { bets: '1 bet', bestCall: null, standing: null, line: '1 bet' } })
        })
    })

    describe('crew', () => {
        const slide = cupSlide(recapFixture('cup-crew'), storyContext())!

        it('credits the matches covered per role on the default duration', () => {
            expect(slide.lede).toEqual([
                { text: 'Crew.', mark: 'accent' },
                { text: ' You covered 19 matches of the Test Cup 2026.' },
            ])
            expect(slide.main).toMatchObject({
                variant: 'crew',
                covered: 19,
                unit: 'matches',
                roles: ['Cast 9 matches', 'Streamed 6 matches', 'Adminned 4 matches'],
            })
            expect(slide.durationMs).toBe(20_000)
        })

        it('adds the predictor facts and tiles when the crew member bet', () => {
            expect(slide.main).toMatchObject({
                predictions: {
                    bets: '31 bets',
                    bestCall: { label: 'Granite Owls to win their quarter-final', payout: '1,250 coins' },
                    standing: 'Top 12%',
                },
            })
            expect(slide.tiles).toEqual([
                { label: 'Bets Placed', value: '31' },
                { label: 'Predictor Rank', value: 'Top 12%' },
            ])
        })

        it('says one match in the singular and has no tiles without bets', () => {
            const { predictions: _p, ...cup } = recapFixture('cup-crew').chapters.cup!
            const slide = cupSlide(withCup({ ...cup, crew_roles: [{ role: 'referee', matches: 1 }] }), storyContext())!
            expect(slide.main).toMatchObject({ covered: 1, unit: 'match', roles: ['Adminned 1 match'], predictions: null })
            expect(slide.tiles).toEqual([])
        })
    })

    describe('predictor only', () => {
        const slide = cupSlide(recapFixture('cup-predictor'), storyContext())!

        it('shows the bets, the standing and no best call when none paid', () => {
            expect(slide.lede).toEqual([
                { text: 'Predictor.', mark: 'accent' },
                { text: ' You predicted the Test Cup 2026 from Twitch chat.' },
            ])
            expect(slide.main).toEqual({
                variant: 'predictor',
                bets: 44,
                unit: 'bets',
                predictions: { bets: '44 bets', bestCall: null, standing: '#1 of 72', line: '44 bets · #1 of 72 on the Leaderboard' },
            })
            expect(slide.tiles).toEqual([{ label: 'Predictor Rank', value: '#1 of 72' }])
        })

        it('drops out when a crew cup has neither roles nor bets', () => {
            const { predictions: _p, ...cup } = recapFixture('cup-predictor').chapters.cup!
            expect(cupSlide(withCup(cup), storyContext())).toBeNull()
        })
    })

    describe('joke', () => {
        const joke = (cup: Cup) => cupSlide(withCup(cup), storyContext())!.joke
        const crewCup = () => recapFixture('cup-crew').chapters.cup!

        it('starts from the clean group stage line', () => {
            expect(cupSlide(recapFixture('full'), storyContext())!.joke)
                .toBe('Group stage: 12 maps played, 12 won. Not a single map dropped, beasts.')
        })

        it('crowns a gold team', () => {
            expect(joke({ ...fullCup(), medal: 'gold', one_map_from_gold: undefined, group_maps: [10, 12] }))
                .toBe('6 matches won. The trophy shelf has a new tenant.')
        })

        it('counts the maps a one-map-from-gold team won on the way', () => {
            expect(joke({ ...fullCup(), group_maps: [10, 12] }))
                .toBe('21 maps won across the cup. Next year: the last one.')
        })

        it('notices a signature pick that never lost', () => {
            expect(joke({ ...fullCup(), medal: undefined, one_map_from_gold: undefined, group_maps: [10, 12], signature: { map: 'CTF-BT-TestCascade', picked: 4, won: 4 } }))
                .toBe('You picked TestCascade 4 times and won it every time. Comfort food.')
        })

        it('thanks a crew member for the matches covered', () => {
            expect(cupSlide(recapFixture('cup-crew'), storyContext())!.joke)
                .toBe('19 matches covered. You carried the event.')
        })

        it('tips a hat to a predictor-only player', () => {
            expect(cupSlide(recapFixture('cup-predictor'), storyContext())!.joke)
                .toBe('44 bets placed without playing a single map. A strategic mastermind.')
        })

        it('keeps a single covered match out of the jokes', () => {
            const { predictions: _p, ...cup } = crewCup()
            expect(joke({ ...cup, crew_roles: [{ role: 'caster', matches: 1 }] })).toBeNull()
        })

        it('reads a single predictor-only bet in the singular', () => {
            const cup = recapFixture('cup-predictor').chapters.cup!
            expect(joke({ ...cup, predictions: { ...cup.predictions!, bets: 1 } }))
                .toBe('1 bet placed without playing a single map. A strategic mastermind.')
        })

        it('falls back to the best call of a player who bet', () => {
            expect(joke({ ...fullCup(), medal: undefined, one_map_from_gold: undefined, group_maps: [10, 12] }))
                .toBe('Your best call paid 640 coins. The crystal ball worked.')
        })

        it('has no line when nothing stands out', () => {
            expect(cupSlide(recapFixture('cup-unplaced'), storyContext())!.joke).toBeNull()
            const { best_call: _b, ...noCall } = crewCup().predictions!
            expect(joke({ ...crewCup(), crew_roles: [], predictions: { ...noCall, bets: 0 } })).toBeNull()
        })

        it('keeps a group stage without maps and a single-pick signature out of the jokes', () => {
            const { predictions: _p, ...cup } = fullCup()
            expect(joke({ ...cup, medal: undefined, one_map_from_gold: undefined, group_maps: [0, 0], signature: { map: 'CTF-BT-TestCascade', picked: 1, won: 1 } }))
                .toBeNull()
        })
    })
})

