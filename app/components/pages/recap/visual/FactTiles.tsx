import { MAX_TILES, type FactTile } from '../storyTypes'
import { RISE_ORDER, rise } from './motion'

const SEPARATOR = ' · '

function splitValue(value: string): { head: string; rest: string | null } {
    const [head, ...rest] = value.split(SEPARATOR)
    return { head, rest: rest.length > 0 ? rest.join(SEPARATOR) : null }
}

export function FactTiles({ tiles }: { tiles: FactTile[] }) {
    if (tiles.length === 0) return null
    return (
        <div className="story-facts" data-slide-tiles="">
            {tiles.slice(0, MAX_TILES.landscape).map((tile, position) => {
                const { head, rest } = splitValue(tile.value)
                return (
                    <div key={`${position}:${tile.label}`} className="story-fact" {...rise(RISE_ORDER.tiles + position)}>
                        <span className="story-micro">{tile.label}</span>
                        <span className="story-fact-value story-num" data-tone={tile.tone}>{head}</span>
                        {rest && <span className="story-fact-sub">{rest}</span>}
                    </div>
                )
            })}
        </div>
    )
}
