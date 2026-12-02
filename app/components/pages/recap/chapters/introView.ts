import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type IntroMain = never

export function introSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
