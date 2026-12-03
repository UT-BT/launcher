import { Fragment } from 'react'
import type { SlideProps } from '../storyTypes'
import { rise } from '../visual/motion'
import { RingedAvatar, StoryAlias } from './crewAvatar'
import type { NoteMain } from './noteView'
import './note.css'

export function NoteSlide({ slide }: SlideProps<NoteMain>) {
    const { lines, by } = slide.main
    return (
        <div className="story-card story-edge recap-note" data-note="" {...rise(2)}>
            <span className="recap-note-quote" aria-hidden="true">{'“'}</span>
            <p className="recap-note-text" data-note-text="">
                {lines.map((line, position) => (
                    <Fragment key={position}>
                        {position > 0 && <br />}
                        {line}
                    </Fragment>
                ))}
            </p>
            <div className="recap-note-sig" data-note-by={by.id}>
                <RingedAvatar person={by} maxPx={40} className="recap-note-ring" />
                <span className="recap-note-who">
                    <StoryAlias person={by} className="recap-note-name" />
                    <span className="recap-note-team">UTBT</span>
                </span>
            </div>
        </div>
    )
}
