import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type OpeningMain = never

export function openingSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
