import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import { teamAvatarUrl, type PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import type { Chapter, StoryLayout, StorySlide } from '../storyTypes'
import { ClanSlide } from './ClanSlide'
import { clanSlide, type ClanMain } from './clanView'

const FULL = recapFixture('full')
const ME = FULL.player
const CLAN = FULL.chapters.clan as Chapter<'clan'>

function render(recap: PlayerRecap, layout: StoryLayout = 'landscape'): string {
    const ctx = storyContext({ layout })
    const slide = clanSlide(recap, ctx) as StorySlide & { main: ClanMain }
    return renderToStaticMarkup(
        <ThemeProvider>
            <ClanSlide slide={slide} active direction={1} reducedMotion={false} layout={layout} onNext={() => {}} ctx={ctx} />
        </ThemeProvider>,
    )
}

function withClan(clan: Partial<Chapter<'clan'>>): PlayerRecap {
    return { ...FULL, chapters: { ...FULL.chapters, clan: { ...CLAN, ...clan } } }
}

describe('ClanSlide', () => {
    const markup = render(FULL)

    it('draws the clan crest from the team avatar route with its name, tag and rank', () => {
        const crest = teamAvatarUrl({ id: CLAN.id, has_avatar: true, avatar_updated: null }) as string
        expect(markup).toContain(`src="${crest.replace(/&/g, '&amp;')}"`)
        expect(markup).toContain('Gilded Hares')
        expect(markup).toContain('[GLD]')
        expect(markup).toContain('#2 of 14')
    })

    it('draws a roster row per member through PlayerInfo with the player highlighted', () => {
        for (const member of CLAN.members) expect(markup).toContain(`data-clan-member="${member.id}"`)
        expect(markup.match(/data-me=""/g)).toHaveLength(1)
        expect(markup).toMatch(new RegExp(`data-clan-member="${ME.id}" data-me=""`))
        expect(markup).toContain('MossyGlider')
    })

    it('names the founder and the top capper and gives the player\'s share', () => {
        expect(markup).toContain(`data-clan-founder="${CLAN.founder.id}"`)
        expect(markup).toContain(`data-clan-top="${CLAN.top.id}"`)
        expect(markup).toContain('data-clan-share=""')
        expect(markup).not.toContain('data-clan-founder-chip')
    })

    it('shows the founder chip instead of a founder line when the player founded it', () => {
        const founded = render(withClan({ founder: { id: ME.id, alias: ME.alias } }))
        expect(founded).toContain('data-clan-founder-chip=""')
        expect(founded).not.toContain('data-clan-founder=')
    })

    it('leaves out the share for a clan of one', () => {
        const solo = render(withClan({ members: [{ id: ME.id, alias: ME.alias, caps: 420, hours: 51.2, wrs: 3 }], founder: ME, top: { ...ME, caps: 420 } }))
        expect(solo).not.toContain('data-clan-share')
        expect(solo).not.toContain('data-clan-more')
    })

    it('draws neither a founder nor a top capper line when the payload has none to show', () => {
        const { founder: _absent, ...rest } = CLAN
        const clan = { ...rest, top: { ...CLAN.top, caps: 0 } } as Chapter<'clan'>
        const bare = render({ ...FULL, chapters: { ...FULL.chapters, clan } })
        expect(bare).not.toContain('data-clan-founder')
        expect(bare).not.toContain('data-clan-top')
        expect(bare).toContain('data-clan-roster=""')
    })

    it('counts the members below the cut', () => {
        const many = Array.from({ length: 10 }, (_, index) => ({ id: `90000000000001990${index}`, alias: `Member${index}`, caps: 900 - index, hours: 10, wrs: 0 }))
        expect(render(withClan({ members: [...many, CLAN.members[0]] }), 'portrait')).toContain('data-clan-more="6"')
    })
})
