import type { Person, PlayerRecap } from '@/app/utils/api'
import { displayMapName } from '@/app/utils/format'
import { pickJoke } from '../jokes'
import { formatCount, formatHours, formatRecapDate } from '../storyFormat'
import {
    DEFAULT_DURATION_MS,
    SLIDE_PALETTES,
    type Chapter,
    type FactTile,
    type LedePart,
    type StoryContext,
    type StoryLayout,
    type StorySlide,
} from '../storyTypes'
import { MAPPER_JOKES } from './mapperJokes'

export type MapperCard = {
    map: string
    name: string
    released: string
    difficulty: string | null
    othersHours: string
    players: string
    caps: string
    wrHolder: Person | null
}

export type MapperMain = {
    hours: string
    caption: string
    cards: MapperCard[]
    more: number
}

export type MapperJokeData = {
    maps: number
    players: number
    othersHours: number
    released: number
    year: number
    leastCapped: { name: string; players: number; caps: number } | null
}

export const MAPPER_CARDS: Readonly<Record<StoryLayout, number>> = { landscape: 3, portrait: 2 }

type MapperMap = Chapter<'mapper'>['maps'][number]

const DECIMAL = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const ROUND_HERO_FROM = 100

export function plural(count: number, one: string, many = `${one}s`): string {
    return `${formatCount(count)} ${count === 1 ? one : many}`
}

export function mapperHeroHours(hours: number): string {
    return hours >= ROUND_HERO_FROM ? formatCount(Math.round(hours)) : DECIMAL.format(hours)
}

function byOthersHours(a: MapperMap, b: MapperMap): number {
    return b.others_hours - a.others_hours || b.players - a.players || a.released_at.localeCompare(b.released_at)
}

export function leastCappedMap(maps: MapperMap[]): MapperMap | null {
    return maps
        .filter(map => map.players > 0)
        .reduce<MapperMap | null>((best, map) => {
            if (!best) return map
            const rate = map.caps / map.players
            const bestRate = best.caps / best.players
            return rate < bestRate || (rate === bestRate && map.players > best.players) ? map : best
        }, null)
}

function card(map: MapperMap, year: number): MapperCard {
    return {
        map: map.map,
        name: displayMapName(map.map),
        released: formatRecapDate(map.released_at, { year: !map.released_at.startsWith(String(year)) }),
        difficulty: map.difficulty === null ? null : DECIMAL.format(map.difficulty),
        othersHours: formatHours(map.others_hours),
        players: formatCount(map.players),
        caps: formatCount(map.caps),
        wrHolder: map.wr_holder ?? null,
    }
}

function yourMaps(count: number): string {
    return count === 1 ? 'your map' : `your ${formatCount(count)} maps`
}

function mapperLede(mapper: Chapter<'mapper'>, year: number): LedePart[] {
    const yours = mapper.maps.length === 1 ? 'your map' : 'your maps'
    if (mapper.players === 0 && mapper.released > 0) {
        return [{ text: 'You put ' }, { text: plural(mapper.released, 'map'), mark: 'accent' }, { text: ` out there in ${year}.` }]
    }
    if (mapper.players === 0) {
        return [{ text: 'Nobody else ran ' }, { text: yourMaps(mapper.maps.length), mark: 'accent' }, { text: ` in ${year}.` }]
    }
    return [{ text: plural(mapper.players, 'player'), mark: 'accent' }, { text: ` ran ${yours} in ${year}.` }]
}

function mapperTiles(mapper: Chapter<'mapper'>, ranked: MapperMap[], year: number): FactTile[] {
    const caps = mapper.maps.reduce((sum, map) => sum + map.caps, 0)
    const hardest = mapper.maps
        .filter((map): map is MapperMap & { difficulty: number } => map.difficulty !== null)
        .reduce<(MapperMap & { difficulty: number }) | null>((best, map) => (!best || map.difficulty > best.difficulty ? map : best), null)
    const candidates: (FactTile | null)[] = [
        mapper.released > 0 ? { label: `Released in ${year}`, value: plural(mapper.released, 'map') } : null,
        { label: 'Caps by Others', value: formatCount(caps), tone: 'caps' },
        ranked.length > 1 && ranked[0].others_hours > 0
            ? { label: 'Most Played', value: `${displayMapName(ranked[0].map)} · ${formatHours(ranked[0].others_hours)}`, tone: 'playtime' }
            : null,
        mapper.maps.length > 1 && hardest ? { label: 'Hardest Map', value: `${displayMapName(hardest.map)} · Difficulty ${DECIMAL.format(hardest.difficulty)}` } : null,
    ]
    return candidates.filter((tile): tile is FactTile => tile !== null)
}

export function mapperSlide(recap: PlayerRecap, ctx: StoryContext): StorySlide | null {
    const mapper = recap.chapters.mapper
    if (!mapper || mapper.maps.length === 0) return null
    const ranked = [...mapper.maps].sort(byOthersHours)
    const shown = ranked.slice(0, MAPPER_CARDS[ctx.layout])
    const least = leastCappedMap(mapper.maps)
    const main: MapperMain = {
        hours: mapperHeroHours(mapper.others_hours),
        caption: `that other players spent on ${yourMaps(mapper.maps.length)} in ${recap.year}.`,
        cards: shown.map(map => card(map, recap.year)),
        more: mapper.maps.length - shown.length,
    }
    const jokeData: MapperJokeData = {
        maps: mapper.maps.length,
        players: mapper.players,
        othersHours: mapper.others_hours,
        released: mapper.released,
        year: recap.year,
        leastCapped: least ? { name: displayMapName(least.map), players: least.players, caps: least.caps } : null,
    }
    return {
        key: 'mapper',
        palette: SLIDE_PALETTES.mapper,
        durationMs: DEFAULT_DURATION_MS,
        label: 'Your Maps',
        lede: mapperLede(mapper, recap.year),
        main,
        tiles: mapperTiles(mapper, ranked, recap.year),
        joke: pickJoke(MAPPER_JOKES, jokeData),
    }
}
