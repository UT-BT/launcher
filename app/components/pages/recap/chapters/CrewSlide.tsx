import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { rise } from '../visual/motion'
import { RingedAvatar, StoryAlias } from './crewAvatar'
import type { CrewMain } from './crewView'
import './crew.css'

export function CrewSlide({ slide }: SlideProps<CrewMain>) {
    const { top, mates, beats } = slide.main
    return (
        <div className="story-body recap-crew-body" data-crew="">
            <div className="recap-crew-top" data-crew-top={top.id}>
                <span {...rise(2)}>
                    <RingedAvatar person={top} maxPx={200} className="recap-crew-top-ring" />
                </span>
                <div className="recap-crew-who">
                    <span className="story-micro" {...rise(2)}>Most time on a server with you</span>
                    <span className="recap-crew-name" {...rise(2)}>
                        <StoryAlias person={top} />
                    </span>
                    <span className="recap-crew-together" {...rise(3)}>
                        <DisplayNumber value={top.hours} />
                        <span className="recap-crew-together-unit">hours<br />together</span>
                    </span>
                    {beats && <p className="recap-crew-sub story-wide" data-crew-sub="" {...rise(4)}>{beats}</p>}
                </div>
            </div>
            {mates.length > 0 && (
                <div className="recap-crew-others">
                    {mates.map((mate, position) => (
                        <div key={mate.id} className="story-card recap-crew-mate" data-crew-mate={mate.id} {...rise(4 + position)}>
                            <RingedAvatar person={mate} maxPx={50} className="recap-crew-mate-ring" />
                            <span className="recap-crew-mate-text">
                                <StoryAlias person={mate} className="recap-crew-mate-name" />
                                <span className="recap-crew-mate-hours story-num">{mate.hours}</span>
                            </span>
                            <span className="recap-crew-mate-rank">#{mate.rank}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
