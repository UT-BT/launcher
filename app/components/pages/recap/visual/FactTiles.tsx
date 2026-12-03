import { MAX_TILES, type FactTile } from '../storyTypes'
import { RISE_ORDER, rise } from './motion'

export function FactTiles({ tiles }: { tiles: FactTile[] }) {
    if (tiles.length === 0) return null
    return (
        <div className="story-facts" data-slide-tiles="">
            {tiles.slice(0, MAX_TILES.landscape).map((tile, position) => (
                <div key={`${position}:${tile.label}`} className="story-card story-fact" {...rise(RISE_ORDER.tiles + position)}>
                    <span className="story-micro">{tile.label}</span>
                    <span className="story-fact-value story-num" data-tone={tile.tone}>{tile.value}</span>
                </div>
            ))}
        </div>
    )
}
