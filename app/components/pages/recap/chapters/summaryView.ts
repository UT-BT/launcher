import type { PlayerRecap } from '@/app/utils/api'
import { SLIDE_PALETTES, type StoryContext, type StorySlide } from '../storyTypes'

export type SummaryMain = { alias: string; year: number }

export function summarySlide(recap: PlayerRecap, _ctx: StoryContext): StorySlide {
    const main: SummaryMain = { alias: recap.player.alias, year: recap.year }
    return {
        key: 'summary',
        palette: SLIDE_PALETTES.summary,
        durationMs: null,
        label: `UTBT Recap ${recap.year}`,
        lede: [{ text: recap.player.alias, mark: 'accent' }],
        main,
        tiles: [],
        joke: null,
    }
}
