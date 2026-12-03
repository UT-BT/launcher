import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { screenshotUrlFor } from '@/app/utils/mapScreenshots'
import { storyContext } from '../storyContextFixture'
import type { Chapter, StorySlide } from '../storyTypes'
import { MapperSlide } from './MapperSlide'
import { mapperSlide, type MapperMain } from './mapperView'

const MAPPER = recapFixture('mapper')
const CHAPTER = MAPPER.chapters.mapper as Chapter<'mapper'>

function render(recap: PlayerRecap): string {
    const ctx = storyContext()
    const slide = mapperSlide(recap, ctx) as StorySlide & { main: MapperMain }
    return renderToStaticMarkup(
        <ThemeProvider>
            <MapperSlide slide={slide} active direction={1} reducedMotion={false} layout="landscape" onNext={() => {}} ctx={ctx} />
        </ThemeProvider>,
    )
}

describe('MapperSlide', () => {
    const markup = render(MAPPER)

    it('makes the hours others spent the hero', () => {
        expect(markup).toContain('113')
        expect(markup).toContain('that other players spent on your 3 maps in 2026.')
    })

    it('draws a card per map with its screenshot, release date, numbers and WR holder', () => {
        for (const map of CHAPTER.maps) {
            expect(markup).toContain(`data-mapper-card="${map.map}"`)
            expect(markup).toContain(`src="${screenshotUrlFor('derived', map.map, 'card').replace(/&/g, '&amp;')}"`)
        }
        expect(markup).toContain('TestVault')
        expect(markup).toContain('Feb 14')
        expect(markup).toContain('7.8')
        expect(markup).toContain('data-mapper-wr="900000000000010011"')
        expect(markup).toContain('SableKite')
    })

    it('leaves out the difficulty and WR rows a map does not have', () => {
        const one = render({ ...MAPPER, chapters: { mapper: { ...CHAPTER, maps: [CHAPTER.maps[2]] } } })
        expect(one).not.toContain('Difficulty')
        expect(one).not.toContain('data-mapper-wr')
        expect(one).not.toContain('data-mapper-more')
    })

    it('counts the maps that did not fit', () => {
        const maps = Array.from({ length: 5 }, (_, index) => ({ ...CHAPTER.maps[0], map: `CTF-BT-TestStack${index}` }))
        expect(render({ ...MAPPER, chapters: { mapper: { ...CHAPTER, maps } } })).toContain('+2 more maps')
    })
})
