import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type RunsMain = never

export function runsSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
