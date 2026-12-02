import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type CrewMain = never

export function crewSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
