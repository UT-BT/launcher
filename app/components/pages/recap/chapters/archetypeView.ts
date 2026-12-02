import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type ArchetypeMain = never

export function archetypeSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
