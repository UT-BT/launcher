import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type ClockMain = never

export function clockSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
