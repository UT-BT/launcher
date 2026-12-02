import type { PlayerRecap } from '@/app/utils/api'
import type { StoryContext, StorySlide } from '../storyTypes'

export type NoteMain = never

export function noteSlide(_recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    return null
}
