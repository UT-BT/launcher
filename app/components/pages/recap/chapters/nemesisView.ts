import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type NemesisMain = never

export function nemesisSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
