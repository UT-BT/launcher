import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import { avatarSizeFor, getAvatarUrl, type PlayerRecap } from '@/app/utils/api'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import type { StorySlide } from '../storyTypes'
import { NoteSlide } from './NoteSlide'
import { noteSlide, type NoteMain } from './noteView'

const SIGNER = { id: '900000000000019001', alias: 'QuillWarden' }

function withNote(text: string): PlayerRecap {
    const base = recapFixture('full')
    return { ...base, chapters: { ...base.chapters, note: { text, by: SIGNER } } }
}

function render(recap: PlayerRecap): string {
    const ctx = storyContext()
    const slide = noteSlide(recap, ctx) as StorySlide & { main: NoteMain }
    return renderToStaticMarkup(
        <ThemeProvider>
            <NoteSlide slide={slide} active direction={1} reducedMotion={false} layout="landscape" onNext={() => {}} ctx={ctx} />
        </ThemeProvider>,
    )
}

function noteText(markup: string): string {
    return markup.match(/<p class="recap-note-text" data-note-text="">(.*?)<\/p>/)?.[1] ?? ''
}

describe('NoteSlide', () => {
    it('keeps the line breaks as breaks in one paragraph', () => {
        expect(noteText(render(withNote('First line.\nSecond line.\n\nAfter a gap.'))))
            .toBe('First line.<br/>Second line.<br/><br/>After a gap.')
    })

    it('renders markup-like characters as text, never as markup', () => {
        const markup = render(withNote('<b>Bold</b> and *stars*\n<script>alert(1)</script>'))
        expect(noteText(markup)).toBe('&lt;b&gt;Bold&lt;/b&gt; and *stars*<br/>&lt;script&gt;alert(1)&lt;/script&gt;')
        expect(markup).not.toContain('<b>')
        expect(markup).not.toContain('<script>')
    })

    it('signs the note with the payload signer through the avatar helpers and PlayerInfo', () => {
        const markup = render(withNote('Good runs.'))
        expect(markup).toContain(`data-note-by="${SIGNER.id}"`)
        expect(markup).toContain(`data-recap-alias="${SIGNER.id}"`)
        expect(markup).toContain(`src="${getAvatarUrl(SIGNER.id, avatarSizeFor(40)).replace(/&/g, '&amp;')}"`)
        expect(markup).toContain('QuillWarden')
    })
})
