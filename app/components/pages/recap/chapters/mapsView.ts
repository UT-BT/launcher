import type { PlayerRecap, RecapUnit } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { formatCount, formatHours, formatShare } from '../storyFormat'
import {
    DEFAULT_DURATION_MS,
    MAX_TILES,
    SLIDE_PALETTES,
    type Chapter,
    type FactTile,
    type LedePart,
    type StoryContext,
    type StorySlide,
} from '../storyTypes'
import { MAPS_JOKES } from './mapsJokes'
import { bareMapName, formatDifficulty, mapInitials, mapPrefix, plural } from './mapsName'

export type MapsCard = {
    map: string
    prefix: string
    name: string
    initials: string
    hours: string | null
    caps: string
    difficulty: string | null
}

export type MapsMain = {
    unit: RecapUnit
    maps: MapsCard[]
}

type TopMap = Chapter<'maps'>['top'][number]

const TOP_MAPS = 5

function ranked(top: TopMap[], unit: RecapUnit): TopMap[] {
    const score = (map: TopMap) => (unit === 'caps' ? map.caps : map.hours)
    return [...top].sort((a, b) => score(b) - score(a)).slice(0, TOP_MAPS)
}

function card(map: TopMap, unit: RecapUnit): MapsCard {
    return {
        map: map.map,
        prefix: mapPrefix(map.map),
        name: bareMapName(map.map),
        initials: mapInitials(map.map),
        hours: unit === 'hours' && map.hours > 0 ? formatHours(map.hours) : null,
        caps: plural(formatCount(map.caps), map.caps, 'cap'),
        difficulty: map.difficulty === null ? null : formatDifficulty(map.difficulty),
    }
}

function lede(maps: Chapter<'maps'>, first: MapsCard, unit: RecapUnit): LedePart[] {
    const count = unit === 'caps'
        ? `You capped ${formatCount(maps.capped)} maps and kept coming back to `
        : `You played ${formatCount(Math.max(maps.played, maps.capped))} maps, but you kept coming back to `
    return [
        { text: count },
        { text: first.name, mark: 'accent' },
        { text: '.' },
    ]
}

function mapsCapped(maps: Chapter<'maps'>): string {
    const capped = maps.played > maps.capped
        ? `${formatCount(maps.capped)} of ${formatCount(maps.played)} played`
        : formatCount(maps.capped)
    return maps.first_time > 0 ? `${capped} · ${formatCount(maps.first_time)} for the first time` : capped
}

function tiles(maps: Chapter<'maps'>, unit: RecapUnit): FactTile[] {
    const candidates: (FactTile | null)[] = [
        { label: 'Maps Capped', value: mapsCapped(maps), tone: 'caps' },
        maps.hardest_new ? {
            label: 'Hardest New Cap',
            value: `${bareMapName(maps.hardest_new.map)} · Difficulty ${formatDifficulty(maps.hardest_new.difficulty)}. ${maps.hardest_new.cappers_ever === 1
                ? 'Only 1 player has ever capped it'
                : `Only ${formatCount(maps.hardest_new.cappers_ever)} players have ever capped it`}`,
        } : null,
        maps.hardest_earned && unit === 'hours' && maps.hardest_earned.hours > 0 ? {
            label: 'Hardest Earned Cap',
            value: `${bareMapName(maps.hardest_earned.map)} · ${formatHours(maps.hardest_earned.hours)} for ${plural(formatCount(maps.hardest_earned.caps), maps.hardest_earned.caps, 'cap')}`,
            tone: 'playtime',
        } : null,
        maps.new_releases && maps.new_releases.total > 0 ? {
            label: 'New Releases Capped',
            value: `${formatCount(maps.new_releases.capped)} of ${formatCount(maps.new_releases.total)} new maps · ${formatShare(maps.new_releases.capped / maps.new_releases.total)}`,
            tone: 'caps',
        } : null,
        maps.difficulty && unit === 'hours' && maps.difficulty.most_played_hours > 0 ? {
            label: 'Average Difficulty',
            value: `${formatDifficulty(maps.difficulty.average)} · Most played: Difficulty ${formatDifficulty(maps.difficulty.most_played)} (${formatHours(maps.difficulty.most_played_hours)})`,
        } : null,
    ]
    return candidates.filter((tile): tile is FactTile => tile !== null)
}

export function mapsSlide(recap: PlayerRecap, ctx: StoryContext): StorySlide | null {
    const maps = recap.chapters.maps
    if (!maps || maps.top.length === 0) return null
    const unit = recap.unit
    const top = ranked(maps.top, unit)
    const cards = top.map(map => card(map, unit))
    const main: MapsMain = { unit, maps: cards }
    return {
        key: 'maps',
        palette: SLIDE_PALETTES.maps,
        durationMs: DEFAULT_DURATION_MS,
        label: 'Your Top Maps',
        lede: lede(maps, cards[0], unit),
        main,
        tiles: tiles(maps, unit).slice(0, MAX_TILES[ctx.layout]),
        joke: pickJoke(MAPS_JOKES, { maps, unit, first: top[0] }),
    }
}
