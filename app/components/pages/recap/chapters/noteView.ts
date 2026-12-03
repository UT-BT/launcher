import type { Person, PlayerRecap } from '@/app/utils/api'
import { DEFAULT_DURATION_MS, SLIDE_PALETTES, type StoryContext, type StorySlide } from '../storyTypes'

export type NoteMain = {
    lines: string[]
    by: Person
}

const LINE_BREAK = /\r\n|\r|\n/

export function noteSlide(recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    const note = recap.chapters.note
    const text = note?.text.trim()
    if (!note || !text) return null

    const main: NoteMain = {
        lines: text.split(LINE_BREAK),
        by: { id: note.by.id, alias: note.by.alias },
    }

    return {
        key: 'note',
        palette: SLIDE_PALETTES.note,
        durationMs: DEFAULT_DURATION_MS,
        label: `A Note From ${note.by.alias}`,
        lede: [],
        main,
        tiles: [],
        joke: null,
    }
}
