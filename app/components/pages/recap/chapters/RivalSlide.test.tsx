import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import { avatarSizeFor, getAvatarUrl, type PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import type { StorySlide } from '../storyTypes'
import { RivalSlide } from './RivalSlide'
import { rivalSlide, type RivalMain } from './rivalView'

function render(recap: PlayerRecap): string {
    const ctx = storyContext()
    const slide = rivalSlide(recap, ctx) as StorySlide & { main: RivalMain }
    return renderToStaticMarkup(
        <ThemeProvider>
            <RivalSlide slide={slide} active direction={1} reducedMotion={false} layout="landscape" onNext={() => {}} ctx={ctx} />
        </ThemeProvider>,
    )
}

describe('RivalSlide', () => {
    const markup = render(recapFixture('full'))

    it('puts the player on the red side and the rival on the blue side, face to face', () => {
        const me = markup.indexOf('data-rival-side="me"')
        const vs = markup.indexOf('>VS<')
        const them = markup.indexOf('data-rival-side="them"')
        expect(me).toBeGreaterThan(-1)
        expect(vs).toBeGreaterThan(me)
        expect(them).toBeGreaterThan(vs)
        expect(markup).toContain('data-ring-side="me"')
        expect(markup).toContain('data-ring-side="them"')
    })

    it('draws both avatars from the avatar helpers and names both through PlayerInfo', () => {
        for (const id of ['900000000000010001', '900000000000010007']) {
            expect(markup).toContain(`src="${getAvatarUrl(id, avatarSizeFor(170)).replace(/&/g, '&amp;')}"`)
            expect(markup).toContain(`data-recap-alias="${id}"`)
        }
    })

    it('shows the score both ways', () => {
        expect(markup).toMatch(/>9<\/span>.*taken from them/)
        expect(markup).toMatch(/>7<\/span>.*taken from you/)
    })

    it('lists the maps involved', () => {
        expect(markup.match(/data-rival-ground=/g)).toHaveLength(4)
        expect(markup).toContain('TestCascade')
    })

    it('has no maps row without maps', () => {
        const base = recapFixture('full')
        const bare = render({ ...base, chapters: { ...base.chapters, rival: { ...base.chapters.rival!, maps: [] } } })
        expect(bare).not.toContain('data-rival-grounds')
    })
})
