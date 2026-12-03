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
    const entrance = rise(3 + order)
    return (
        <div className="recap-mapper-card" data-mapper-card={card.map} data-rise={entrance['data-rise']} style={{ ...entrance.style, '--tilt': order } as CSSProperties}>
            <span className="recap-mapper-print">
                <MapThumbnail mapName={card.map} size="card" fit="cover" alt="" className="recap-mapper-shot" />
            </span>
            <div className="recap-mapper-text">
                <span className="recap-mapper-name">
                    {prefix && <span className="recap-mapper-prefix">{prefix}</span>}
                    <span className="recap-mapper-bare">{card.name}</span>
                </span>
                <span className="recap-mapper-released">Released {card.released}</span>
                <dl className="recap-mapper-stats">
                    <div>
                        <dd>{card.players}</dd>
                        <dt>players</dt>
                    </div>
                    <div>
                        <dd data-tone="caps">{card.caps}</dd>
                        <dt>caps</dt>
                    </div>
                    <div>
                        <dd data-tone="playtime">{card.othersHours}</dd>
                        <dt>played by others</dt>
                    </div>
                </dl>
                {(card.difficulty !== null || card.wrHolder) && (
                    <span className="recap-mapper-extra story-wide">
                        {card.difficulty !== null && <span>Difficulty <b>{card.difficulty}</b></span>}
                        {card.wrHolder && (
                            <span className="recap-mapper-wr" data-tone="records" data-mapper-wr={card.wrHolder.id}>
                                WR: <PlayerInfo userId={card.wrHolder.id} alias={card.wrHolder.alias} presentation="name" size="sm" interactive={false} />
                            </span>
                        )}
                    </span>
                )}
            </div>
        </div>
    )
}

export function MapperSlide({ slide }: SlideProps<MapperMain>) {
    const main = slide.main
    return (
        <div className="story-body recap-mapper-body" data-mapper="">
            <div className="recap-mapper-stat">
                <DisplayNumber value={main.hours} unit="hours" rise={2} />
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
