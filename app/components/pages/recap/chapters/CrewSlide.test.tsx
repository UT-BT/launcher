import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import { avatarSizeFor, getAvatarUrl, type PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import type { StorySlide } from '../storyTypes'
import { CrewSlide } from './CrewSlide'
import { crewSlide, type CrewMain } from './crewView'

function render(recap: PlayerRecap): string {
    const ctx = storyContext()
    const slide = crewSlide(recap, ctx) as StorySlide & { main: CrewMain }
    return renderToStaticMarkup(
        <ThemeProvider>
            <CrewSlide slide={slide} active direction={1} reducedMotion={false} layout="landscape" onNext={() => {}} ctx={ctx} />
        </ThemeProvider>,
    )
}

function escaped(url: string): string {
    return url.replace(/&/g, '&amp;')
}

describe('CrewSlide', () => {
    const markup = render(recapFixture('full'))

    it('draws the top crew member with a large ringed avatar from the avatar helpers', () => {
        expect(markup).toContain('data-crew-top="900000000000010002"')
        expect(markup).toContain(`src="${escaped(getAvatarUrl('900000000000010002', avatarSizeFor(200)))}"`)
    })

    it('names every crew member through PlayerInfo beside the avatar', () => {
        for (const id of ['900000000000010002', '900000000000010003', '900000000000010006']) {
            expect(markup).toContain(`data-recap-alias="${id}"`)
        }
        expect(markup).toContain('PebbleDash')
        expect(markup).toContain('131.4')
    })

    it('lists the next four as ranked mates with their hours', () => {
        expect(markup.match(/data-crew-mate=/g)).toHaveLength(4)
        expect(markup).toContain('#5')
        expect(markup).toContain('40.1 h')
    })

    it('marks the together-beats sub-line as wide, so the phone layout hides it', () => {
        expect(markup).toMatch(/class="recap-crew-sub story-wide" data-crew-sub=""[^>]*>That&#x27;s more than 91%/)
    })

    it('leaves out the sub-line and the mates when there are none', () => {
        const base = recapFixture('full')
        const lone = render({
            ...base,
            chapters: { ...base.chapters, crew: { ...base.chapters.crew!, together: base.chapters.crew!.together.slice(0, 1), together_beats_pct: 0 } },
        })
        expect(lone).not.toContain('data-crew-sub')
        expect(lone).not.toContain('recap-crew-others')
    })
})
