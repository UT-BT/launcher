import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type MapperMain = never

export function mapperSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
