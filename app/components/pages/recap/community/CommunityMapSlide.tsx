import { mapLabel } from '../chapters/recordsMapName'
import { MapName, MapShot } from '../chapters/recordsMapShot'
import type { SlideProps } from '../storyTypes'
import { RISE_ORDER, rise } from '../visual/motion'
import type { CommunityMapMain } from './communityStoryView'
import './community.css'

export function CommunityMapSlide({ slide }: SlideProps<CommunityMapMain>) {
    const { map } = slide.main
    return (
        <div className="community-map" data-community-map={map}>
            <div {...rise(RISE_ORDER.main)}>
                <MapShot map={map} size="hero" className="community-map-shot" />
            </div>
            <div className="community-map-text" {...rise(RISE_ORDER.main + 1)}>
                <span className="story-chip">Map of the year</span>
                <MapName label={mapLabel(map)} className="community-map-name" />
            </div>
        </div>
    )
}
