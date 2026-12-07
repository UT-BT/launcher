import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { buildStory } from '../storyView'
import { storyContext } from '../storyContextFixture'
import type { Chapter, StoryContext } from '../storyTypes'
import { CLAN_ROSTER_ROWS, clanSlide, type ClanMain } from './clanView'

type Clan = Chapter<'clan'>
type Member = Clan['members'][number]

const FULL = recapFixture('full')
const ME = FULL.player
const CLAN = FULL.chapters.clan as Clan

function withClan(clan: Partial<Clan>, base: PlayerRecap = FULL): PlayerRecap {
    return { ...base, chapters: { ...base.chapters, clan: { ...CLAN, ...clan } } }
}

function slideOf(recap: PlayerRecap, ctx: Partial<StoryContext> = {}) {
    const slide = clanSlide(recap, storyContext(ctx))
    if (!slide) throw new Error('expected a clan slide')
    return { ...slide, main: slide.main as ClanMain }
}

function member(index: number, caps: number, overrides: Partial<Member> = {}): Member {
    return { id: `9000000000000199${String(index).padStart(2, '0')}`, alias: `Member${index}`, caps, hours: caps / 10, wrs: 0, ...overrides }
}

describe('clanSlide', () => {
    it('drops out when the recap has no clan chapter', () => {
        const { clan: _absent, ...chapters } = FULL.chapters
        expect(clanSlide({ ...FULL, chapters }, storyContext())).toBeNull()
        expect(clanSlide(recapFixture('mapper'), storyContext())).toBeNull()
    })

    it('is a dense teal slide that leads with the clan rank among clans', () => {
        const slide = slideOf(FULL)
        expect(slide).toMatchObject({ key: 'clan', palette: 'teal', durationMs: 28_000, label: 'Your Clan' })
        expect(slide.lede).toEqual([
            { text: 'Gilded Hares', mark: 'accent' },
            { text: ' finished #2 of 14 clans in caps.' },
        ])
        expect(slide.main).toMatchObject({ id: CLAN.id, name: 'Gilded Hares', tag: 'GLD', rank: '#2 of 14' })
    })

    it('shows the rank as the payload gives it, even near the bottom of the field', () => {
        const slide = slideOf(withClan({ rank: 13, of: 14 }))
        expect(slide.main.rank).toBe('#13 of 14')
        expect(slide.lede[1].text).toBe(' finished #13 of 14 clans in caps.')
        expect(slideOf(withClan({ rank: 1, of: 1 })).lede[1].text).toBe(' finished #1 of 1 clan in caps.')
    })

    it('lists the members by caps with the player highlighted and bars against the top capper', () => {
        const { roster, more } = slideOf(FULL).main
        expect(roster.map(row => row.alias)).toEqual(['MossyGlider', 'NovaTrail', 'QuartzHopper', 'TidalWisp', 'FrostFennec'])
        expect(roster.filter(row => row.me).map(row => row.id)).toEqual([ME.id])
        expect(roster[0]).toMatchObject({ caps: '1,988', hours: '274.1h', wrs: '38', bar: 1, me: false, founder: true })
        expect(roster[1]).toMatchObject({ caps: '1,734', hours: '241.6h', wrs: '61', me: true, founder: false })
        expect(roster[1].bar).toBeCloseTo(1734 / 1988)
        expect(more).toBe(0)
    })

    it('gives the player\'s share of the clan\'s caps, hours and WRs', () => {
        expect(slideOf(FULL).main.share).toEqual({ caps: '27%', hours: '27%', wrs: '52%' })
    })

    it('names the founder and the top capper, and knows when either is the player', () => {
        const member = slideOf(FULL).main
        expect(member.founder).toEqual({ id: CLAN.founder.id, alias: 'MossyGlider', me: false })
        expect(member.top).toEqual({ id: CLAN.top.id, alias: 'MossyGlider', caps: '1,988', me: false })
        const founder = slideOf(withClan({ founder: { id: ME.id, alias: ME.alias } })).main
        expect(founder.founder?.me).toBe(true)
        expect(founder.roster.find(row => row.me)?.founder).toBe(true)
        expect(slideOf(withClan({ top: { id: ME.id, alias: ME.alias, caps: 1734 } })).main.top?.me).toBe(true)
    })

    it('leaves out the founder when the payload has none', () => {
        const { founder: _absent, ...rest } = CLAN
        const slide = slideOf({ ...FULL, chapters: { ...FULL.chapters, clan: rest as Clan } })
        expect(slide.main.founder).toBeNull()
        expect(slide.main.roster.some(row => row.founder)).toBe(false)
        const carried = { ...rest, top: { id: ME.id, alias: ME.alias, caps: 1734 } } as Clan
        expect(slideOf({ ...FULL, chapters: { ...FULL.chapters, clan: carried } }).joke).toBeNull()
    })

    it('leaves out the top capper when nobody capped', () => {
        expect(slideOf(withClan({ top: { id: CLAN.top.id, alias: 'MossyGlider', caps: 0 } })).main.top).toBeNull()
    })

    describe('a one-member clan', () => {
        const solo = withClan({
            members: [{ id: ME.id, alias: ME.alias, caps: 420, hours: 51.2, wrs: 3 }],
            caps: 420,
            hours: 51.2,
            wrs: 3,
            founder: { id: ME.id, alias: ME.alias },
            top: { id: ME.id, alias: ME.alias, caps: 420 },
        })

        it('shows one row and no share', () => {
            const slide = slideOf(solo)
            expect(slide.main.roster).toHaveLength(1)
            expect(slide.main.share).toBeNull()
            expect(slide.tiles.map(tile => tile.label)).toEqual(['Clan Caps', 'Clan WRs', 'Clan Hours'])
        })

        it('jokes about the clan of one', () => {
            expect(slideOf(solo).joke).toBe('A clan of one. Every cap Gilded Hares made this year was yours.')
        })

        it('has no clan-of-one line without a cap', () => {
            const idle = withClan({ members: [{ id: ME.id, alias: ME.alias, caps: 0, hours: 3, wrs: 0 }], caps: 0, founder: ME, top: { ...ME, caps: 0 } })
            expect(slideOf(idle).joke).toBeNull()
        })
    })

    describe('many members', () => {
        const many = Array.from({ length: 12 }, (_, index) => member(index, 2000 - index * 100))

        it('caps the roster at what fits for the layout', () => {
            const recap = withClan({ members: [...many, { ...CLAN.members[0], caps: 1990 }] })
            expect(slideOf(recap).main.roster).toHaveLength(CLAN_ROSTER_ROWS.landscape)
            expect(slideOf(recap).main.more).toBe(13 - CLAN_ROSTER_ROWS.landscape)
            expect(slideOf(recap, { layout: 'portrait' }).main.roster).toHaveLength(CLAN_ROSTER_ROWS.portrait)
            expect(slideOf(recap, { layout: 'portrait' }).main.more).toBe(13 - CLAN_ROSTER_ROWS.portrait)
        })

        it('always shows the player, in the last row when they are below the cut', () => {
            const recap = withClan({ members: [...many, { ...CLAN.members[0], caps: 3 }] })
            for (const layout of ['landscape', 'portrait'] as const) {
                const { roster } = slideOf(recap, { layout }).main
                expect(roster).toHaveLength(CLAN_ROSTER_ROWS[layout])
                expect(roster.at(-1)).toMatchObject({ id: ME.id, me: true, caps: '3' })
                expect(roster.slice(0, -1).map(row => row.alias)).toEqual(many.slice(0, CLAN_ROSTER_ROWS[layout] - 1).map(row => row.alias))
            }
        })

        it('keeps the player where they are when they make the cut', () => {
            const recap = withClan({ members: [...many, { ...CLAN.members[0], caps: 1850 }] })
            const { roster } = slideOf(recap).main
            expect(roster.findIndex(row => row.me)).toBe(2)
        })
    })

    describe('tiles', () => {
        it('puts clan caps, your share, clan WRs and clan hours in that order', () => {
            expect(slideOf(FULL).tiles).toEqual([
                { label: 'Clan Caps', value: '6,412', tone: 'caps' },
                { label: 'Your Share', value: '27% of caps' },
                { label: 'Clan WRs', value: '117', tone: 'records' },
                { label: 'Clan Hours', value: '903.5h', tone: 'playtime' },
            ])
        })

        it('skips a clan without WRs', () => {
            expect(slideOf(withClan({ wrs: 0 })).tiles.map(tile => tile.label)).toEqual(['Clan Caps', 'Your Share', 'Clan Hours'])
        })

        it('keeps the first two on phone', () => {
            const slide = buildStory(FULL, storyContext({ layout: 'portrait' })).find(candidate => candidate.key === 'clan')
            expect(slide?.tiles.map(tile => tile.label)).toEqual(['Clan Caps', 'Your Share'])
        })
    })

    describe('jokes', () => {
        const founder = { id: ME.id, alias: ME.alias }

        it('says the founder was carried by another top capper', () => {
            expect(slideOf(withClan({ founder })).joke).toBe('You founded it, but MossyGlider carried it with 1,988 caps.')
        })

        it('says the player founded it and carried it', () => {
            const recap = withClan({ founder, top: { ...founder, caps: 1734 } })
            expect(slideOf(recap).joke).toBe('You founded it, then carried it with 1,734 caps. Leading from the front.')
        })

        it('says the player carried someone else\'s clan', () => {
            const recap = withClan({ top: { ...founder, caps: 1 } })
            expect(slideOf(recap).joke).toBe('MossyGlider founded it, but you carried it with 1 cap.')
        })

        it('has no line when the player is neither founder nor top capper', () => {
            expect(slideOf(FULL).joke).toBeNull()
        })

        it('has no line when nobody capped', () => {
            expect(slideOf(withClan({ founder, top: { id: CLAN.top.id, alias: 'MossyGlider', caps: 0 } })).joke).toBeNull()
        })
    })
})
