import { describe, expect, it } from 'vitest'
import type { PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { buildStory } from '../storyView'
import { noteSlide, type NoteMain } from './noteView'

const FULL = recapFixture('full')
const SIGNER = { id: '900000000000019001', alias: 'QuillWarden' }

function withNote(text: string, base: PlayerRecap = FULL): PlayerRecap {
    return { ...base, chapters: { ...base.chapters, note: { text, by: SIGNER } } }
}

function slideOf(recap: PlayerRecap) {
    const slide = noteSlide(recap, storyContext())
    if (!slide) throw new Error('expected a note slide')
    return slide as typeof slide & { main: NoteMain }
}

describe('noteSlide', () => {
    it('drops out when the recap has no note chapter', () => {
        const { note: _absent, ...chapters } = recapFixture('full').chapters
        expect(noteSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })

    it('drops out when the note is only whitespace', () => {
        expect(noteSlide(withNote(' \n\t\n '), storyContext())).toBeNull()
    })

    it('builds the black slide with no lede, no tiles and no joke', () => {
        const slide = slideOf(FULL)
        expect(slide.key).toBe('note')
        expect(slide.palette).toBe('black')
        expect(slide.durationMs).toBe(20_000)
        expect(slide.lede).toEqual([])
        expect(slide.tiles).toEqual([])
        expect(slide.joke).toBeNull()
    })

    it('is signed by the alias the payload names, in the label and the signature', () => {
        const slide = slideOf(withNote('Good runs.'))
        expect(slide.label).toBe('A Note From QuillWarden')
        expect(slide.main.by).toEqual(SIGNER)
        expect(slideOf(FULL).label).toBe('A Note From LanternKeeper')
    })

    it('keeps the line breaks, including blank lines, and trims the ends', () => {
        expect(slideOf(withNote('\nFirst line.\r\nSecond line.\n\nAfter a gap.\rLast.\n')).main.lines)
            .toEqual(['First line.', 'Second line.', '', 'After a gap.', 'Last.'])
    })

    it('keeps characters that look like markup as plain text', () => {
        expect(slideOf(withNote('<b>Bold</b> *stars* _under_ &amp; [link](x)')).main.lines)
            .toEqual(['<b>Bold</b> *stars* _under_ &amp; [link](x)'])
    })

    it('sits right after the player type slide, before the summary', () => {
        const keys = buildStory(FULL, storyContext()).map(slide => slide.key)
        expect(keys.slice(-3)).toEqual(['archetype', 'note', 'summary'])
    })

    it('follows the previous slide when there is no player type', () => {
        const keys = buildStory(withNote('Hello.', recapFixture('no-archetype')), storyContext()).map(slide => slide.key)
        expect(keys.slice(-2)).toEqual(['note', 'summary'])
        expect(buildStory(recapFixture('no-archetype'), storyContext()).map(slide => slide.key)).not.toContain('note')
    })
})
