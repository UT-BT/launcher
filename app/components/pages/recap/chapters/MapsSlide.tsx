import { useState, type ReactNode } from 'react'
import { Clock, Flag, Gauge } from 'lucide-react'
import {
    SCREENSHOT_SIZE_PX,
    nextScreenshotStage,
    screenshotUrlFor,
    type MapThumbnailSize,
    type ScreenshotStage,
} from '@/app/utils/mapScreenshots'
import type { SlideProps } from '../storyTypes'
import { RISE_ORDER, rise } from '../visual/motion'
import type { MapsCard, MapsMain } from './mapsView'
import './maps.css'

function MapShot({ card, size, children }: { card: MapsCard; size: MapThumbnailSize; children?: ReactNode }) {
    const [stage, setStage] = useState<ScreenshotStage>('derived')
    const missing = stage === 'default'
    return (
        <span className="story-maps-shot" data-initials={missing ? card.initials : undefined}>
            {!missing && (
                <img
                    src={screenshotUrlFor(stage, card.map, size)}
                    alt=""
                    width={SCREENSHOT_SIZE_PX[size]}
                    height={SCREENSHOT_SIZE_PX[size]}
                    decoding="async"
                    onError={() => setStage(nextScreenshotStage(stage))}
                />
            )}
            {children}
        </span>
    )
}

function MapName({ card }: { card: MapsCard }) {
    return (
        <span className="story-maps-name">
            {card.prefix && <span className="story-maps-prefix">{card.prefix}</span>}
            <span className="story-maps-title">{card.name}</span>
        </span>
    )
}

function MapMeta({ card }: { card: MapsCard }) {
    return (
        <span className="story-maps-meta">
            {card.hours && <span data-tone="playtime"><Clock aria-hidden />{card.hours}</span>}
            <span data-tone="caps"><Flag aria-hidden />{card.caps}</span>
            {card.difficulty && <span><Gauge aria-hidden />Difficulty {card.difficulty}</span>}
        </span>
    )
}

export function MapsSlide({ slide }: SlideProps<MapsMain>) {
    const [first, ...rest] = slide.main.maps
    if (!first) return null
    return (
        <div className="story-body story-maps-body">
            <div className="story-maps-first" {...rise(RISE_ORDER.main)}>
                <span className="story-maps-print">
                    <MapShot key={first.map} card={first} size="hero" />
                    <span className="story-maps-rank">#1</span>
                </span>
                <div className="story-maps-first-text">
                    <MapName card={first} />
                    <MapMeta card={first} />
                </div>
            </div>
            {rest.length > 0 && (
                <div className="story-maps-list">
                    {rest.map((card, position) => (
                        <div key={card.map} className="story-maps-row" {...rise(RISE_ORDER.main + 1 + position)}>
                            <span className="story-maps-n">{position + 2}</span>
                            <MapShot key={card.map} card={card} size="card" />
                            <span className="story-maps-rowtext">
                                <MapName card={card} />
                                <MapMeta card={card} />
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}
