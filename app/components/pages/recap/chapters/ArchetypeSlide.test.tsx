import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { badgeFor } from '../badges/badges'
import { storyContext } from '../storyContextFixture'
import type { StorySlide } from '../storyTypes'
import { ArchetypeSlide } from './ArchetypeSlide'
import { archetypeSlide, type ArchetypeMain } from './archetypeView'

function render(recap: PlayerRecap): string {
    const ctx = storyContext()
    const slide = archetypeSlide(recap, ctx) as StorySlide & { main: ArchetypeMain }
    return renderToStaticMarkup(
        <ArchetypeSlide slide={slide} active direction={1} reducedMotion={false} layout="landscape" onNext={() => {}} ctx={ctx} />,
    )
}

describe('ArchetypeSlide', () => {
    const markup = render(recapFixture('full-pct'))

    it('draws the archetype badge, its name and the roast', () => {
        expect(markup).toContain(`src="${badgeFor('night_owl').replace(/'/g, '&#x27;')}"`)
        expect(markup).toContain('The Night Owl')
        expect(markup).toContain('data-arch-roast=""')
    })

    it('draws one bar per trait, sized by its share, strongest first', () => {
        expect(markup.match(/data-arch-trait="([a-z_]+)"/g)).toEqual([
            'data-arch-trait="night_owl"',
            'data-arch-trait="specialist"',
            'data-arch-trait="grinder"',
        ])
        expect(markup).toContain('--arch-share:0.97;')
        expect(markup).toContain('--arch-share:0.82;')
        expect(markup).toContain('Top 3%')
    })

    it('leaves the trait card out when there are no traits', () => {
        expect(render(recapFixture('mapper'))).not.toContain('data-arch-traits')
    })
})
