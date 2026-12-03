import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { mapLabel } from '../chapters/recordsMapName'
import { MapName, MapShot } from '../chapters/recordsMapShot'
import type { SlideProps } from '../storyTypes'
import { RISE_ORDER, rise } from '../visual/motion'
import type { CommunityMapper, CommunityNewMap, CommunityNewMapsMain } from './communityStoryView'
import './community.css'

function NewMapRow({ entry, rank }: { entry: CommunityNewMap; rank: number }) {
    return (
        <li className="community-newmap" data-new-map={entry.map}>
            <span className="community-rank">{rank}</span>
            <MapShot map={entry.map} size="card" className="community-newmap-shot" />
            <span className="community-newmap-text">
                <MapName label={mapLabel(entry.map)} />
                {entry.author && <PlayerInfo userId={entry.author.id} alias={entry.author.alias} size="sm" interactive={false} />}
            </span>
            <span className="community-newmap-players story-num">{entry.players}</span>
        </li>
    )
}

function MapperCard({ mapper }: { mapper: CommunityMapper }) {
    return (
        <div className="story-card story-edge community-mapper" data-top-mapper="" {...rise(RISE_ORDER.main + 1)}>
            <span className="story-micro">Top mapper</span>
            <PlayerInfo userId={mapper.person.id} alias={mapper.person.alias} size="lg" interactive={false} />
            <span className="story-chips">
                <span className="story-chip">{mapper.hours} played by others</span>
                <span className="story-chip">{mapper.maps}</span>
            </span>
        </div>
    )
}

export function CommunityNewMapsSlide({ slide }: SlideProps<CommunityNewMapsMain>) {
    const { top, mapper } = slide.main
    return (
        <div className="story-body community-newmaps" data-single={top.length === 0 || !mapper ? '' : undefined}>
            {top.length > 0 && (
                <ol className="story-card community-newmap-list" data-new-maps="" {...rise(RISE_ORDER.main)}>
                    {top.map((entry, position) => <NewMapRow key={entry.map} entry={entry} rank={position + 1} />)}
                </ol>
            )}
            {mapper && <MapperCard mapper={mapper} />}
        </div>
    )
}
