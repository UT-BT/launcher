import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type RecordsMain = never

export function recordsSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
