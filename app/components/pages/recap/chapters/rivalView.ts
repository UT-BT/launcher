import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type RivalMain = never

export function rivalSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
