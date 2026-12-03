import { describe, expect, it } from 'vitest'
import type { CommunityRecap } from '@/app/utils/api'
import { communityRecapFixture } from '@/app/utils/fixtures/recapFixtures'
import { SITE_ORIGIN } from '@/app/utils/siteOrigin'
import { INTRO_LABEL, isIntroDay } from '../chapters/introView'
import { storyContext } from '../storyContextFixture'
import { SLIDE_PALETTES, type StoryContext, type StorySlide } from '../storyTypes'
import { buildCommunityStory } from '../storyView'
import {
    communityDaySlide,
    communityFameSlide,
    communityMapSlide,
    communityNewMapsSlide,
    communityNumbersSlide,
    communityStory,
    isCommunityIntroDay,
    communitySummarySlide,
    type CommunityDayMain,
    type CommunityFameMain,
    type CommunityMapMain,
    type CommunityNewMapsMain,
    type CommunityNumbersMain,
    type CommunitySummaryMain,
} from './communityStoryView'

const RECAP_2026 = communityRecapFixture('community-2026')
const RECAP_2022 = communityRecapFixture('community-2022')
const VISITOR = storyContext({ viewer: 'anonymous', hasOwnRecap: false })
const NOT_DECEMBER = storyContext({ viewer: 'anonymous', hasOwnRecap: false, today: '2026-11-20' })

function keys(slides: StorySlide[]): string[] {
    return slides.map(slide => slide.key)
}

function withoutCup(recap: CommunityRecap): CommunityRecap {
    const { cup: _cup, ...rest } = recap
    return rest
}

function tileLabels(slide: StorySlide | null): string[] {
    return slide?.tiles.map(tile => tile.label) ?? []
}

describe('communityStory', () => {
    it('plays the intro, every community slide and the summary for the 2026 fixture in December', () => {
        expect(keys(communityStory(RECAP_2026, VISITOR))).toEqual([
            'intro',
            'community-numbers',
            'community-map',
            'community-new-maps',
            'community-day',
            'community-cup',
            'community-fame',
            'community-summary',
        ])
    })

    it('plays the caps-only 2022 fixture without the intro, the new maps or the cup', () => {
        expect(keys(communityStory(RECAP_2022, VISITOR))).toEqual([
            'community-numbers',
            'community-map',
            'community-day',
            'community-fame',
            'community-summary',
        ])
    })

    it('leaves out the cup slide in a year without a cup', () => {
        expect(keys(communityStory(withoutCup(RECAP_2026), VISITOR))).not.toContain('community-cup')
    })

    it('opens on the numbers outside December', () => {
        expect(keys(communityStory(RECAP_2026, NOT_DECEMBER))[0]).toBe('community-numbers')
    })

    it('opens on the gift box in December of the newest live year only', () => {
        const intro = communityStory(RECAP_2026, VISITOR)[0]
        expect(intro).toMatchObject({ key: 'intro', palette: 'classic', durationMs: null, main: { year: 2026, player: null }, tiles: [], joke: null })
        expect(keys(communityStory(RECAP_2026, storyContext({ viewer: 'anonymous', newestLiveYear: 2027 })))[0]).toBe('community-numbers')
    })

    it('uses the same December rule and label as the player intro', () => {
        for (const today of ['2026-12-01', '2026-12-31', '2026-11-30', '2027-01-02']) {
            for (const [year, newest] of [[2026, 2026], [2025, 2026]]) {
                expect(isCommunityIntroDay(today, year, newest)).toBe(isIntroDay(today, year, newest))
            }
        }
        expect(communityStory(RECAP_2026, VISITOR)[0].label).toBe(INTRO_LABEL)
    })

    it('gives every slide its community palette, and only the intro and summary wait for the viewer', () => {
        for (const slide of communityStory(RECAP_2026, VISITOR)) {
            expect(slide.palette).toBe(SLIDE_PALETTES[slide.key])
            expect(slide.durationMs === null).toBe(slide.key === 'intro' || slide.key === 'community-summary')
            expect(slide.lede.length > 0 || slide.key === 'intro').toBe(true)
        }
    })

    it('keeps 4 tiles in landscape and the first 2 on phone', () => {
        const landscape = buildCommunityStory(RECAP_2026, VISITOR).find(slide => slide.key === 'community-numbers')
        const portrait = buildCommunityStory(RECAP_2026, { ...VISITOR, layout: 'portrait' }).find(slide => slide.key === 'community-numbers')
        expect(tileLabels(landscape ?? null)).toEqual(['Deaths', 'Dodges', 'Spectating', 'Maps Capped'])
        expect(tileLabels(portrait ?? null)).toEqual(['Deaths', 'Dodges'])
    })
})

describe('community-numbers', () => {
    it('shows the year in numbers with hours first', () => {
        const slide = communityNumbersSlide(RECAP_2026, VISITOR)
        const main = slide?.main as CommunityNumbersMain
        expect(main.figures.map(figure => [figure.label, figure.value])).toEqual([
            ['Hours Played', '18,433'],
            ['Caps', '128,904'],
            ['Players With a Recap', '412'],
            ['World Records', '2,117'],
            ['Maps Added', '186'],
            ['New Players', '233'],
        ])
        expect(slide?.lede).toEqual([{ text: 'UTBT played ' }, { text: '18,433 hours', mark: 'playtime' }, { text: ' in 2026.' }])
    })

    it('shows caps in a caps-only year and skips the hours and a zero count', () => {
        const slide = communityNumbersSlide(RECAP_2022, VISITOR)
        const main = slide?.main as CommunityNumbersMain
        expect(main.figures.map(figure => figure.label)).toEqual(['Caps', 'Players With a Recap', 'World Records', 'New Players'])
        expect(slide?.lede).toEqual([{ text: 'UTBT capped ' }, { text: '30,215 times', mark: 'caps' }, { text: ' in 2022.' }])
    })

    it('lists the extra totals as tiles in priority order', () => {
        expect(communityNumbersSlide(RECAP_2026, VISITOR)?.tiles).toEqual([
            { label: 'Deaths', value: '1,630,442' },
            { label: 'Dodges', value: '411,208' },
            { label: 'Spectating', value: '9,921.4h', tone: 'playtime' },
            { label: 'Maps Capped', value: '1,374', tone: 'caps' },
        ])
    })

    it('skips a null extra total, so the next one moves up', () => {
        expect(tileLabels(communityNumbersSlide(RECAP_2022, VISITOR))).toEqual(['Deaths', 'Maps Capped'])
        const noDodges = { ...RECAP_2026, totals: { ...RECAP_2026.totals, dodges: null } }
        expect(tileLabels(communityNumbersSlide(noDodges, VISITOR))).toEqual(['Deaths', 'Spectating', 'Maps Capped'])
    })

    it('jokes about deaths per cap', () => {
        expect(communityNumbersSlide(RECAP_2026, VISITOR)?.joke).toBe('About 13 deaths for every cap. Character building.')
    })
})

describe('community-map', () => {
    it('shows the map of the year with its screenshot name and its priority tiles', () => {
        const slide = communityMapSlide(RECAP_2026, VISITOR)
        expect((slide?.main as CommunityMapMain).map).toBe('CTF-BT-TestCascade')
        expect(slide?.tiles).toEqual([
            { label: 'Players', value: '211' },
            { label: 'Hours', value: '1,288.4h', tone: 'playtime' },
            { label: 'Hardest Map', value: 'TestMarrow · 23.5h per cap' },
            { label: 'Most-Beaten Record', value: 'TestDrift · 23 new records', tone: 'records' },
        ])
    })

    it('shows caps in a caps-only year and has no hardest map', () => {
        expect(communityMapSlide(RECAP_2022, VISITOR)?.tiles).toEqual([
            { label: 'Players', value: '77' },
            { label: 'Caps', value: '2,210', tone: 'caps' },
            { label: 'Most-Beaten Record', value: 'TestEmber · 11 new records', tone: 'records' },
        ])
    })

    it('drops out without a map of the year', () => {
        const { map_of_the_year: _map, ...rest } = RECAP_2026
        expect(communityMapSlide(rest, VISITOR)).toBeNull()
    })

    it('jokes about the hardest map, then about the most-beaten record', () => {
        expect(communityMapSlide(RECAP_2026, VISITOR)?.joke).toBe('TestMarrow took 211 hours and only had 9 caps. Brutal.')
        expect(communityMapSlide(RECAP_2022, VISITOR)?.joke).toBe("TestEmber's record changed hands 11 times. Slippery bugger.")
    })
})

describe('community-new-maps', () => {
    it('lists the top 5 new maps by players and the top mapper', () => {
        const main = communityNewMapsSlide(RECAP_2026, VISITOR)?.main as CommunityNewMapsMain
        expect(main.top.map(entry => [entry.map, entry.players, entry.author?.alias ?? null])).toEqual([
            ['CTF-BT-TestNimbus', '118 players', 'NovaTrail'],
            ['CTF-BT-TestVault', '97 players', 'InkwellBadger'],
            ['CTF-BT-TestPinnacle', '84 players', null],
            ['CTF-BT-TestGrotto', '71 players', 'InkwellBadger'],
            ['CTF-BT-TestQuarrel', '52 players', 'NovaTrail'],
        ])
        expect(main.mapper).toEqual({ person: { id: '900000000000010033', alias: 'InkwellBadger' }, hours: '422.9h', maps: '9 maps' })
    })

    it('leads with the count of new maps', () => {
        expect(communityNewMapsSlide(RECAP_2026, VISITOR)?.lede).toEqual([{ text: '186 new maps', mark: 'accent' }, { text: ' landed in 2026.' }])
    })

    it('keeps the top mapper when no map was added', () => {
        const recap = { ...RECAP_2026, new_maps: { count: 0, top: [] } }
        const slide = communityNewMapsSlide(recap, VISITOR)
        expect((slide?.main as CommunityNewMapsMain).top).toEqual([])
        expect(slide?.lede).toEqual([{ text: 'The mapper of the year.' }])
    })

    it('drops out with no new map and no top mapper', () => {
        expect(communityNewMapsSlide(RECAP_2022, VISITOR)).toBeNull()
    })

    it('jokes about the pace of new maps', () => {
        expect(communityNewMapsSlide(RECAP_2026, VISITOR)?.joke).toBe("That's a new map every 2 days.")
    })

    it('says every day, not more than one a day, at exactly one new map a day', () => {
        const window = { start: '2026-01-01T00:00:00Z', end: '2026-01-11T00:00:00Z' }
        const atPace = { ...RECAP_2026, window, new_maps: { ...RECAP_2026.new_maps, count: 10 } }
        const pastPace = { ...atPace, new_maps: { ...RECAP_2026.new_maps, count: 11 } }
        expect(communityNewMapsSlide(atPace, VISITOR)?.joke).toBe("That's a new map every day.")
        expect(communityNewMapsSlide(pastPace, VISITOR)?.joke).toBe('More than one new map a day. The mappers never sleep.')
    })
})

describe('community-day', () => {
    it('charts caps and hours by UTC month and marks the busiest day', () => {
        const slide = communityDaySlide(RECAP_2026, VISITOR)
        const main = slide?.main as CommunityDayMain
        expect(main.months).toHaveLength(12)
        expect(main.months[8]).toEqual({ label: 'Sep', caps: 14870, hours: 2010.7, capsShare: 1, hoursShare: 1, busiest: true })
        expect(main.months.filter(month => month.busiest)).toHaveLength(1)
        expect(main.busiest).toBe('Sep 12')
        expect(main.hours).toBe(true)
        expect(slide?.lede).toEqual([{ text: 'The busiest day was ' }, { text: 'Saturday, September 12', mark: 'accent' }, { text: '.' }])
    })

    it('shows the busiest day\'s hours and players as tiles', () => {
        expect(communityDaySlide(RECAP_2026, VISITOR)?.tiles).toEqual([
            { label: 'That Day', value: '241.7h', tone: 'playtime' },
            { label: 'Players', value: '96' },
        ])
    })

    it('charts caps only in a caps-only year', () => {
        const slide = communityDaySlide(RECAP_2022, VISITOR)
        const main = slide?.main as CommunityDayMain
        expect(main.hours).toBe(false)
        expect(main.months.every(month => month.hours === null && month.hoursShare === null)).toBe(true)
        expect(main.months[0].capsShare).toBe(0)
        expect(slide?.tiles).toEqual([
            { label: 'That Day', value: '702 caps', tone: 'caps' },
            { label: 'Players', value: '41' },
        ])
    })

    it('charts the months without a mark when there is no busiest day', () => {
        const { busiest_day: _day, ...rest } = RECAP_2026
        const slide = communityDaySlide(rest, VISITOR)
        expect((slide?.main as CommunityDayMain).months.some(month => month.busiest)).toBe(false)
        expect(slide?.tiles).toEqual([])
        expect(slide?.lede).toEqual([{ text: 'Month by month.' }])
    })

    it('drops out without a single cap', () => {
        const recap = { ...RECAP_2026, months: { caps: Array<number>(12).fill(0), hours: null } }
        expect(communityDaySlide(recap, VISITOR)).toBeNull()
    })

    it('jokes about a weekend peak', () => {
        expect(communityDaySlide(RECAP_2026, VISITOR)?.joke).toBe('A Saturday, of course.')
        const weekday = { ...RECAP_2026, busiest_day: { date: '2026-09-15', players: 80, hours: 200 } }
        expect(communityDaySlide(weekday, VISITOR)?.joke).toBe('A Tuesday. Somebody skipped work.')
    })
})

describe('community-cup', () => {
    it('shows the champions and the podium with medals', () => {
        const slide = communityStory(RECAP_2026, VISITOR).find(candidate => candidate.key === 'community-cup')
        expect(slide?.main).toMatchObject({
            event: 'Test Cup 2026',
            podium: [
                { place: 1, medal: 'gold', name: 'Quiet Storm' },
                { place: 2, medal: 'silver', name: 'Velvet Thunder' },
                { place: 3, medal: 'bronze', name: 'Granite Owls' },
            ],
        })
        expect(slide?.lede).toEqual([{ text: 'Quiet Storm', mark: 'accent' }, { text: ' won the Test Cup 2026.' }])
        expect(slide?.joke).toBe('6 players went home with a title and medal.')
    })
})

describe('community-fame', () => {
    it('shows four top-3 lists, maps last', () => {
        const main = communityFameSlide(RECAP_2026, VISITOR)?.main as CommunityFameMain
        expect(main.lists.map(list => [list.key, list.title, list.rows.length])).toEqual([
            ['hours', 'Hours', 3],
            ['caps', 'Caps', 3],
            ['world_records', 'World Records', 3],
            ['maps', 'Maps Capped', 3],
        ])
        expect(main.lists[0].rows[0]).toEqual({ person: { id: '900000000000010003', alias: 'MossyGlider' }, value: '274.1h' })
        expect(main.lists[3].rows[0].value).toBe('402')
    })

    it('skips an empty list, so a caps-only year has three', () => {
        const main = communityFameSlide(RECAP_2022, VISITOR)?.main as CommunityFameMain
        expect(main.lists.map(list => list.key)).toEqual(['caps', 'world_records', 'maps'])
    })

    it('leaves the maps list out when the payload has none', () => {
        const recap = { ...RECAP_2026, hall_of_fame: { ...RECAP_2026.hall_of_fame, maps: [] } }
        const main = communityFameSlide(recap, VISITOR)?.main as CommunityFameMain
        expect(main.lists.map(list => list.key)).toEqual(['hours', 'caps', 'world_records'])
    })

    it('drops out with every list empty', () => {
        const recap = { ...RECAP_2026, hall_of_fame: { hours: [], caps: [], world_records: [], maps: [] } }
        expect(communityFameSlide(recap, VISITOR)).toBeNull()
    })

    it('never names a player in its joke', () => {
        const joke = communityFameSlide(RECAP_2026, VISITOR)?.joke ?? ''
        expect(joke).toBe('402 different maps capped by one player. Some people collect stamps, others collect maps.')
        for (const list of Object.values(RECAP_2026.hall_of_fame)) {
            for (const person of list) expect(joke).not.toContain(person.alias)
        }
    })
})

describe('community-summary', () => {
    function summary(recap: CommunityRecap, ctx: StoryContext): CommunitySummaryMain {
        return communitySummarySlide(recap, ctx).main as CommunitySummaryMain
    }

    it('carries the headline totals, the link to the year and the other years', () => {
        const slide = communitySummarySlide(RECAP_2026, VISITOR)
        const main = slide.main as CommunitySummaryMain
        expect(main.totals.map(total => [total.label, total.value])).toEqual([
            ['Hours', '18,433'],
            ['Caps', '128,904'],
            ['Players', '412'],
            ['World Records', '2,117'],
        ])
        expect(main.link).toBe(`${SITE_ORIGIN}/recap/2026`)
        expect(main.years).toEqual([
            { year: 2026, current: true },
            { year: 2025, current: false },
            { year: 2024, current: false },
            { year: 2023, current: false },
            { year: 2022, current: false },
        ])
        expect(slide).toMatchObject({ key: 'community-summary', palette: 'brand', durationMs: null, label: 'That Was 2026', tiles: [], joke: null })
        expect(slide.lede).toEqual([{ text: "That was UTBT's " }, { text: '2026', mark: 'accent' }, { text: '.' }])
    })

    it('shows caps instead of hours in a caps-only year', () => {
        expect(summary(RECAP_2022, VISITOR).totals.map(total => total.label)).toEqual(['Caps', 'Players', 'World Records', 'Maps Capped'])
    })

    it('hides the year switcher when there is one year', () => {
        expect(summary({ ...RECAP_2026, years: [2026] }, VISITOR).years).toEqual([])
    })

    it('asks a visitor to log in, a player with a Recap to see theirs, and anyone else nothing', () => {
        expect(summary(RECAP_2026, VISITOR).cta).toEqual({ kind: 'login', label: 'Log In to See Yours' })
        expect(summary(RECAP_2026, storyContext({ viewer: 'other', hasOwnRecap: true })).cta).toEqual({ kind: 'own', label: 'See Your Own Recap' })
        expect(summary(RECAP_2026, storyContext({ viewer: 'other', hasOwnRecap: false })).cta).toBeNull()
    })
})
