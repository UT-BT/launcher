import type { CSSProperties } from 'react'
import { MapThumbnail } from '@/app/components/shared/MapThumbnail'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { rise } from '../visual/motion'
import { plural, type MapperCard, type MapperMain } from './mapperView'
import './mapperSlide.css'

function prefixOf(card: MapperCard): string {
    return card.map.endsWith(card.name) ? card.map.slice(0, card.map.length - card.name.length).replace(/[-+]$/, '') : ''
}

function MapCard({ card, order }: { card: MapperCard; order: number }) {
    const prefix = prefixOf(card)
    return (
        <div className="story-card story-edge recap-mapper-card" data-mapper-card={card.map} {...rise(3 + order)}>
            <MapThumbnail mapName={card.map} size="card" fit="blend" alt="" className="recap-mapper-shot" />
            <div className="recap-mapper-text">
                <span className="recap-mapper-name">
                    {prefix && <span className="recap-mapper-prefix">{prefix}</span>}
                    <span className="recap-mapper-bare">{card.name}</span>
                </span>
                <dl className="recap-mapper-facts">
                    <dt>Released</dt>
                    <dd>{card.released}</dd>
                    <dt>Hours by others</dt>
                    <dd data-tone="playtime">{card.othersHours}</dd>
                    <dt>Players</dt>
                    <dd>{card.players}</dd>
                    <dt>Caps</dt>
                    <dd data-tone="caps">{card.caps}</dd>
                    {card.difficulty !== null && (
                        <>
                            <dt className="story-wide">Difficulty</dt>
                            <dd className="story-wide">{card.difficulty}</dd>
                        </>
                    )}
                    {card.wrHolder && (
                        <>
                            <dt className="story-wide">WR</dt>
                            <dd className="story-wide recap-mapper-wr" data-tone="records" data-mapper-wr={card.wrHolder.id}>
                                <PlayerInfo userId={card.wrHolder.id} alias={card.wrHolder.alias} presentation="name" size="sm" interactive={false} />
                            </dd>
                        </>
                    )}
                </dl>
            </div>
        </div>
    )
}

export function MapperSlide({ slide }: SlideProps<MapperMain>) {
    const main = slide.main
    return (
        <div className="story-body recap-mapper-body" data-mapper="">
            <div className="recap-mapper-stat">
                <DisplayNumber value={main.hours} unit="Hours" rise={2} />
                <p className="recap-mapper-caption" {...rise(4)}>{main.caption}</p>
                {main.more > 0 && (
                    <span className="story-chip" data-mapper-more={main.more} {...rise(5)}>+{plural(main.more, 'more map')}</span>
                )}
            </div>
            <div className="recap-mapper-cards" style={{ '--cards': main.cards.length } as CSSProperties}>
                {main.cards.map((card, order) => <MapCard key={card.map} card={card} order={order} />)}
            </div>
        </div>
    )
}
