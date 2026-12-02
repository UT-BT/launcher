import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type MapsMain = never

export function mapsSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
