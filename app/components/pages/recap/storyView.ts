import type { CommunityRecap, PlayerRecap } from '@/app/utils/api'
import { archetypeSlide } from './chapters/archetypeView'
import { clanSlide } from './chapters/clanView'
import { clockSlide } from './chapters/clockView'
import { crewSlide } from './chapters/crewView'
import { cupSlide } from './chapters/cupView'
import { introSlide } from './chapters/introView'
import { mapperSlide } from './chapters/mapperView'
import { mapsSlide } from './chapters/mapsView'
import { nemesisSlide } from './chapters/nemesisView'
import { noteSlide } from './chapters/noteView'
import { openingSlide } from './chapters/openingView'
import { recordsSlide } from './chapters/recordsView'
import { rivalSlide } from './chapters/rivalView'
import { runsSlide } from './chapters/runsView'
import { summarySlide } from './chapters/summaryView'
import { timeSlide } from './chapters/timeView'
import { communityStory } from './community/communityStoryView'
import { MAX_TILES, type StoryContext, type StorySlide } from './storyTypes'

const CHAPTER_SLIDES: readonly ((recap: PlayerRecap, ctx: StoryContext) => StorySlide | null)[] = [
    introSlide,
    openingSlide,
    timeSlide,
    clockSlide,
    mapsSlide,
    runsSlide,
    recordsSlide,
    nemesisSlide,
    crewSlide,
    rivalSlide,
    cupSlide,
    clanSlide,
    mapperSlide,
    archetypeSlide,
    noteSlide,
]

function fitTiles(slides: StorySlide[], ctx: StoryContext): StorySlide[] {
    const max = MAX_TILES[ctx.layout]
    return slides.map(slide => (slide.tiles.length > max ? { ...slide, tiles: slide.tiles.slice(0, max) } : slide))
}

export function buildStory(recap: PlayerRecap, ctx: StoryContext): StorySlide[] {
    const chapters = CHAPTER_SLIDES
        .map(chapterSlide => chapterSlide(recap, ctx))
        .filter((slide): slide is StorySlide => slide !== null)
    return fitTiles([...chapters, summarySlide(recap, ctx)], ctx)
}

export function buildCommunityStory(recap: CommunityRecap, ctx: StoryContext): StorySlide[] {
    return fitTiles(communityStory(recap, ctx), ctx)
}
