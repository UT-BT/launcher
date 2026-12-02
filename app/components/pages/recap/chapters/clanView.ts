import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type ClanMain = never

export function clanSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
