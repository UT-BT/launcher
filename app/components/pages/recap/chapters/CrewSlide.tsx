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
                <span className="recap-crew-top-print" {...rise(2)}>
                    <RingedAvatar person={top} maxPx={200} className="recap-crew-top-ring" />
                </span>
                <div className="recap-crew-who">
                    <span className="story-micro" {...rise(2)}>Most time on a server with you</span>
                    <span className="recap-crew-name" {...rise(2)}>
                        <StoryAlias person={top} />
                    </span>
                    <span className="recap-crew-together" {...rise(3)}>
                        <DisplayNumber value={top.hours} unit="hours together" />
                    </span>
                    {beats && <p className="recap-crew-sub story-wide" data-crew-sub="" {...rise(4)}>{beats}</p>}
                </div>
            </div>
            {mates.length > 0 && (
                <div className="recap-crew-others">
                    <span className="story-micro recap-crew-others-head" {...rise(4)}>Next in Your Crew</span>
                    {mates.map((mate, position) => (
                        <div key={mate.id} className="recap-crew-mate" data-crew-mate={mate.id} {...rise(5 + position)}>
                            <span className="recap-crew-mate-rank">#{mate.rank}</span>
                            <RingedAvatar person={mate} maxPx={64} className="recap-crew-mate-ring" />
                            <StoryAlias person={mate} className="recap-crew-mate-name" />
                            <span className="recap-crew-mate-hours story-num">{mate.hours}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
