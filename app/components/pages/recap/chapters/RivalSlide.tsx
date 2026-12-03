import { MapThumbnail } from '@/app/components/shared/MapThumbnail'
import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { rise } from '../visual/motion'
import { RingedAvatar, StoryAlias } from './crewAvatar'
import type { RivalMain, RivalSide } from './rivalView'
import './rival.css'

function Fighter({ fighter, side, order }: { fighter: RivalSide; side: 'me' | 'them'; order: number }) {
    return (
        <div className="recap-rival-fighter" data-rival-side={side} {...rise(order)}>
            <RingedAvatar person={fighter} maxPx={170} side={side} className="recap-rival-ring" />
            <StoryAlias person={fighter} className="recap-rival-name" />
            <DisplayNumber value={fighter.score} />
            <span className="story-micro">{fighter.caption}</span>
        </div>
    )
}

export function RivalSlide({ slide }: SlideProps<RivalMain>) {
    const { me, them, maps } = slide.main
    return (
        <div className="recap-rival-body" data-rival="">
            <div className="recap-rival-faceoff">
                <Fighter fighter={me} side="me" order={2} />
                <span className="recap-rival-vs" {...rise(3)}>VS</span>
                <Fighter fighter={them} side="them" order={4} />
            </div>
            {maps.length > 0 && (
                <div className="recap-rival-grounds" data-rival-grounds="" {...rise(6)}>
                    <span className="story-micro">Where it happened</span>
                    <div className="recap-rival-ground-row">
                        {maps.map(ground => (
                            <span key={ground.map} className="story-card recap-rival-ground" data-rival-ground={ground.map}>
                                <MapThumbnail mapName={ground.map} alt="" className="recap-rival-shot" />
                                <span className="recap-rival-map">
                                    {ground.prefix && <span className="recap-rival-map-prefix">{ground.prefix}</span>}
                                    <span className="recap-rival-map-name">{ground.name}</span>
                                </span>
                            </span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
