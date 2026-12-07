import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { buildStory } from '../storyView'
import type { Chapter, StoryContext } from '../storyTypes'
import { RECORDS_JOKES } from './recordsJokes'
import { formatGap } from './recordsMapName'
import { recordsSlide, type RecordsMain } from './recordsView'

type Records = Chapter<'records'>

const RIVAL = { id: '900000000000077001', alias: 'SynthOtter' }
const PARTNER = { id: '900000000000077002', alias: 'SynthHeron' }
const HOLDER = { id: '900000000000077003', alias: 'SynthLynx' }

const BASE: Records = {
    solo: 12,
    team: 8,
    solo_maps: 9,
    team_maps: 6,
    standing_held: 11,
    months: [0, 1, 2, 0, 5, 3, 0, 4, 2, 1, 1, 1],
    taken_from: [{ ...RIVAL, n: 5 }, { id: '900000000000077004', alias: 'SynthWren', n: 2 }],
    lost_to: [{ ...RIVAL, n: 3 }],
    medals: { champion: 4, gold: 9, silver: 3, bronze: 1 },
}

const BARE: Records = { ...BASE, taken_from: [], lost_to: [], medals: { champion: 0, gold: 0, silver: 0, bronze: 0 } }

function withRecords(records: Records | undefined): PlayerRecap {
    const recap = recapFixture('full')
    const { records: _drop, ...chapters } = recap.chapters
    return { ...recap, chapters: records ? { ...chapters, records } : chapters }
}

function slideOf(records: Records, ctx: Partial<StoryContext> = {}) {
    const slide = recordsSlide(withRecords(records), storyContext(ctx))
    if (!slide) throw new Error('expected a records slide')
    return slide
}

function mainOf(records: Records): RecordsMain {
    return slideOf(records).main as RecordsMain
}

describe('recordsSlide', () => {
    it('drops out when the recap has no records chapter', () => {
        expect(recordsSlide(withRecords(undefined), storyContext())).toBeNull()
    })

    it('drops out without a record set in the year', () => {
        expect(recordsSlide(withRecords({ ...BASE, solo: 0, team: 0 }), storyContext())).toBeNull()
    })

    it('is the gold slide with the dense duration', () => {
        expect(slideOf(BASE)).toMatchObject({ key: 'records', palette: 'gold', durationMs: 28_000, label: 'World Records' })
    })

    it('ledes with the total in the records colour and the maps', () => {
        expect(slideOf(BASE).lede).toEqual([
            { text: '20 world records', mark: 'records' },
            { text: ' on 15 different maps.' },
        ])
        expect(slideOf({ ...BASE, solo: 1, team: 0, solo_maps: 1, team_maps: 0 }).lede.map(part => part.text).join(''))
            .toBe('1 world record on 1 map.')
    })

    it('shows the total with solo and team counts beside the medal', () => {
        expect(mainOf(BASE)).toMatchObject({
            year: 2026,
            total: '20',
            counts: [{ label: 'Solo', value: '12' }, { label: 'Team', value: '8' }],
        })
    })

    it('draws the medal grid in tier order, zeros included', () => {
        expect(mainOf(BASE).medals).toEqual([
            { tier: 'champion', count: '4' },
            { tier: 'gold', count: '9' },
            { tier: 'silver', count: '3' },
            { tier: 'bronze', count: '1' },
        ])
        expect(mainOf(BARE).medals.map(medal => medal.count)).toEqual(['0', '0', '0', '0'])
    })

    it('says and counting for an ongoing reign', () => {
        expect(mainOf({ ...BASE, longest_reign: { map: 'CTF-BT-SynthSpire', days: 143, ongoing: true } }).reign).toEqual({
            map: 'CTF-BT-SynthSpire', prefix: 'CTF-BT', name: 'SynthSpire', days: '143 days', status: 'and counting',
        })
    })

    it('says how long an ended reign lasted, without naming who ended it', () => {
        expect(mainOf({ ...BASE, longest_reign: { map: 'CTF-BT-SynthSpire', days: 1, ongoing: false } }).reign).toEqual({
            map: 'CTF-BT-SynthSpire', prefix: 'CTF-BT', name: 'SynthSpire', days: '1 day', status: 'at the top',
        })
    })

    it('says under a day for a reign shorter than a day', () => {
        expect(mainOf({ ...BASE, longest_reign: { map: 'CTF-BT-SynthSpire', days: 0, ongoing: true } }).reign?.days).toBe('Under a day')
    })

    it('has no reign card without a reign', () => {
        expect(mainOf(BASE).reign).toBeNull()
    })

    it('names who they took the most records from, and the partner, as persons', () => {
        expect(mainOf({ ...BASE, partner: { ...PARTNER, n: 6 } }).people).toEqual([
            { role: 'taken', label: 'Took the Most From', person: RIVAL, value: '5 WRs' },
            { role: 'partner', label: 'Record Partner', person: PARTNER, value: '6 team WRs' },
        ])
    })

    it('leaves out the taken-from row when nobody lost a record to them, and the partner when there is none', () => {
        expect(mainOf(BARE).people).toEqual([])
        expect(mainOf({ ...BARE, partner: { ...PARTNER, n: 1 } }).people.map(row => row.value)).toEqual(['1 team WR'])
    })

    it('shows the closest miss with the gap, map and holder', () => {
        const miss = { map: 'CTF-BT-SynthMoor', gap: 0.007, holder: HOLDER }
        expect(mainOf({ ...BARE, closest_miss: miss }).people).toEqual([
            { role: 'miss', label: 'Closest Miss', person: HOLDER, value: '0.007 s', detail: 'on SynthMoor' },
        ])
    })

    it('orders the tiles still yours, then best month', () => {
        expect(slideOf(BASE).tiles).toEqual([
            { label: 'Still Yours', value: '11', tone: 'records' },
            { label: 'Best Month', value: '5 in May', tone: 'records' },
        ])
    })

    it('skips still yours at zero and best month without months', () => {
        expect(slideOf({ ...BASE, standing_held: 0, months: [] }).tiles).toEqual([])
    })

    it('keeps the first tile on phone first', () => {
        const phone = buildStory(withRecords(BASE), storyContext({ layout: 'portrait' })).find(slide => slide.key === 'records')
        expect(phone?.tiles.map(tile => tile.label)).toEqual(['Still Yours', 'Best Month'])
    })

    it('renders the full fixture', () => {
        const slide = recordsSlide(recapFixture('full'), storyContext())
        expect((slide?.main as RecordsMain).reign?.status).toBe('and counting')
        expect(slide?.joke).toMatch(/^0\.004 seconds behind /)
    })
})

describe('gap formatting', () => {
    it('keeps three decimals for small gaps', () => {
        expect(formatGap(0.007, 's')).toBe('0.007 s')
        expect(formatGap(0.04, 's')).toBe('0.040 s')
        expect(formatGap(1.2, 'seconds')).toBe('1.200 seconds')
    })

    it('uses cap-time form from a minute up', () => {
        expect(formatGap(75.25, 's')).toBe('01:15.250')
    })

    it('drops the seconds unit from the joke for a gap of a minute or more', () => {
        const miss = { map: 'CTF-BT-SynthMoor', gap: 75.25, holder: HOLDER }
        expect(slideOf({ ...BASE, closest_miss: miss }).joke).toBe("01:15.250 behind SynthLynx on SynthMoor. That's gotta hurt.")
    })
})

describe('records jokes', () => {
    it("starts from the closest-miss line, built from the payload", () => {
        const miss = { map: 'CTF-BT-SynthMoor', gap: 0.007, holder: HOLDER }
        expect(slideOf({ ...BASE, closest_miss: miss }).joke).toBe("0.007 seconds behind SynthLynx on SynthMoor. That's gotta hurt.")
    })

    it('celebrates an ongoing reign without a closest miss', () => {
        expect(slideOf({ ...BASE, longest_reign: { map: 'CTF-BT-SynthSpire', days: 143, ongoing: true } }).joke)
            .toBe('143 days on SynthSpire and still counting. Get comfortable.')
    })

    it('says one day for a reign that just started', () => {
        expect(slideOf({ ...BASE, longest_reign: { map: 'CTF-BT-SynthSpire', days: 1, ongoing: true } }).joke)
            .toBe('1 day on SynthSpire and still counting. Get comfortable.')
    })

    it('skips the reign line for an ongoing reign under a day', () => {
        expect(slideOf({ ...BASE, longest_reign: { map: 'CTF-BT-SynthSpire', days: 0, ongoing: true } }).joke)
            .toBe('11 of them are still yours. Guard them well.')
    })

    it('skips the reign line for an ended reign of one day', () => {
        expect(slideOf({ ...BASE, longest_reign: { map: 'CTF-BT-SynthSpire', days: 1, ongoing: false } }).joke)
            .toBe('11 of them are still yours. Guard them well.')
    })

    it('remembers an ended reign kindly', () => {
        expect(slideOf({ ...BASE, longest_reign: { map: 'CTF-BT-SynthSpire', days: 40, ongoing: false } }).joke)
            .toBe('40 days at the top of SynthSpire. Long enough to unpack.')
    })

    it('falls back to the partner without a miss or a reign', () => {
        expect(slideOf({ ...BASE, partner: { ...PARTNER, n: 6 } }).joke).toBe('6 team WRs with SynthHeron. Some duos are just better.')
    })

    it('needs at least two team WRs for the partner line', () => {
        expect(slideOf({ ...BASE, partner: { ...PARTNER, n: 2 } }).joke).toBe('2 team WRs with SynthHeron. Some duos are just better.')
        expect(slideOf({ ...BASE, partner: { ...PARTNER, n: 1 } }).joke).toBe('11 of them are still yours. Guard them well.')
    })

    it('needs at least two records still held for the still-yours line', () => {
        expect(slideOf({ ...BARE, standing_held: 2 }).joke).toBe('2 of them are still yours. Guard them well.')
        expect(slideOf({ ...BARE, standing_held: 1 }).joke).toBeNull()
    })

    it('falls back to the records still held', () => {
        expect(slideOf(BASE).joke).toBe('11 of them are still yours. Guard them well.')
    })

    it('has no line when nothing applies', () => {
        expect(slideOf({ ...BARE, standing_held: 0 }).joke).toBeNull()
    })

    it('never mentions bans or quitting', () => {
        const records: Records = {
            ...BASE,
            partner: { ...PARTNER, n: 2 },
            longest_reign: { map: 'CTF-BT-SynthSpire', days: 3, ongoing: false },
            closest_miss: { map: 'CTF-BT-SynthMoor', gap: 0.1, holder: HOLDER },
        }
        for (const joke of RECORDS_JOKES) expect(joke.line(records)).not.toMatch(/\b(ban|banned|quit|gave up|give up)\b/i)
    })
})
