import type { Person, PlayerRecap } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { SLIDE_PALETTES, type StoryContext, type StorySlide } from '../storyTypes'
import { INTRO_JOKES } from './introJokes'

export type IntroMain = {
    year: number
    player: Person | null
}

export const INTRO_LABEL = 'UTBT Recap'

const DECEMBER = 12

export function isIntroDay(today: string, year: number, newestLiveYear: number): boolean {
    return Number(today.slice(5, 7)) === DECEMBER && year === newestLiveYear
}

export function introSlide(recap: PlayerRecap, ctx: StoryContext): StorySlide | null {
    if (!isIntroDay(ctx.today, recap.year, ctx.newestLiveYear)) return null
    const main: IntroMain = { year: recap.year, player: { id: recap.player.id, alias: recap.player.alias } }
    return {
        key: 'intro',
        palette: SLIDE_PALETTES.intro,
        durationMs: null,
        label: INTRO_LABEL,
        lede: [],
        main,
        tiles: [],
        joke: pickJoke(INTRO_JOKES, main),
    }
}
