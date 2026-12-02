import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type CupMain = never

export function cupSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
