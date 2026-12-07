import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { mapLabel } from '../chapters/recordsMapName'
import { MapName, MapShot } from '../chapters/recordsMapShot'
import type { SlideProps } from '../storyTypes'
import { RISE_ORDER, rise } from '../visual/motion'
import type { CommunityMapper, CommunityNewMap, CommunityNewMapsMain } from './communityStoryView'
import './community.css'

const COUNT_WITH_UNIT = /^([\d,.]+)\s*(\D.*)$/

function splitCount(text: string): { value: string; unit: string } {
    const match = COUNT_WITH_UNIT.exec(text)
    return match ? { value: match[1], unit: match[2] } : { value: text, unit: '' }
}

function NewMapRow({ entry, rank, order }: { entry: CommunityNewMap; rank: number; order: number }) {
    const players = splitCount(entry.players)
    return (
        <li className="community-newmap" data-new-map={entry.map} {...rise(order)}>
            <span className="community-rank">{rank}</span>
            <MapShot map={entry.map} size="card" className="community-newmap-shot" />
            <span className="community-newmap-text">
                <MapName label={mapLabel(entry.map)} />
                {entry.author && <PlayerInfo userId={entry.author.id} alias={entry.author.alias} size="sm" interactive={false} className="community-newmap-author" />}
            </span>
            <span className="community-newmap-players">
                <b>{players.value}</b>
                {players.unit && <span>{players.unit}</span>}
            </span>
        </li>
    )
}

function MapperCard({ mapper }: { mapper: CommunityMapper }) {
    const hours = splitCount(mapper.hours)
    return (
        <div className="community-mapper" data-top-mapper="" {...rise(RISE_ORDER.main + 1)}>
            <span className="story-micro">Mapper of the Year</span>
            <PlayerInfo userId={mapper.person.id} alias={mapper.person.alias} size="xl" interactive={false} className="community-mapper-player" />
            <span className="community-mapper-figure">
                <span className="community-mapper-value">{hours.value}<small>{hours.unit}</small></span>
                <span className="community-mapper-caption">played by others on their maps</span>
            </span>
            <span className="story-chips">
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
                <ol className="community-newmap-list" data-new-maps="">
                    {top.map((entry, position) => <NewMapRow key={entry.map} entry={entry} rank={position + 1} order={RISE_ORDER.main + position * 0.5} />)}
                </ol>
            )}
            {mapper && <MapperCard mapper={mapper} />}
        </div>
    )
}
