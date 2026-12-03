import type { PlayerRecap } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { formatCount, formatHours, formatRecapInstant } from '../storyFormat'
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
import { NEMESIS_JOKES, times } from './nemesisJokes'
import { bareMapName, counted, mapLabel, type MapLabel } from './recordsMapName'

export type NemesisRunnerUp = MapLabel & { deaths: string; share: number }

export type NemesisMain = MapLabel & {
    deaths: string
    caps: string
    runnersUp: NemesisRunnerUp[]
}

type Nemesis = Chapter<'nemesis'>

function lede(nemesis: Nemesis): LedePart[] {
    return [
        { text: bareMapName(nemesis.map), mark: 'accent' },
        { text: ` killed you ${times(nemesis.deaths)}.` },
    ]
}

function deathsValue(deaths: number): string {
    return counted(deaths, 'death', 'deaths')
}

function perCapValue(deaths: number, caps: number): string {
    const perCap = deaths / caps
    if (perCap < 0.05) return 'under 0.1 deaths'
    return perCap < 0.95 ? `${perCap.toFixed(1)} deaths` : deathsValue(Math.round(perCap))
}

function tiles(nemesis: Nemesis, zone: string): FactTile[] {
    const candidates: (FactTile | null)[] = [
        nemesis.caps > 0 ? { label: 'Per cap', value: perCapValue(nemesis.deaths, nemesis.caps) } : null,
        {
            label: 'Worst single run',
            value: `${deathsValue(nemesis.worst.deaths)} · ${bareMapName(nemesis.worst.map)} · ${formatRecapInstant(nemesis.worst.at, zone)}`,
        },
        nemesis.unbeaten
            ? { label: 'Unbeaten map', value: `${formatHours(nemesis.unbeaten.hours)} on ${bareMapName(nemesis.unbeaten.map)}, no cap` }
            : null,
        nemesis.cup_bans && nemesis.cup_bans > 0 ? { label: 'Cup bans', value: `${formatCount(nemesis.cup_bans)}×` } : null,
        { label: 'All deaths', value: formatCount(nemesis.total_deaths) },
    ]
    return candidates.filter((tile): tile is FactTile => tile !== null).slice(0, MAX_TILES.landscape)
}

function main(nemesis: Nemesis): NemesisMain {
    return {
        ...mapLabel(nemesis.map),
        deaths: formatCount(nemesis.deaths),
        caps: `${counted(nemesis.caps, 'cap', 'caps')} on it`,
        runnersUp: nemesis.runners_up.map(runnerUp => ({
            ...mapLabel(runnerUp.map),
            deaths: formatCount(runnerUp.deaths),
            share: Math.min(1, Math.max(0, runnerUp.deaths / nemesis.deaths)),
        })),
    }
}

export function nemesisSlide(recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    const nemesis = recap.chapters.nemesis
    if (!nemesis || nemesis.deaths <= 0) return null
    return {
        key: 'nemesis',
        palette: SLIDE_PALETTES.nemesis,
        durationMs: DEFAULT_DURATION_MS,
        label: 'Your nemesis',
        lede: lede(nemesis),
        main: main(nemesis),
        tiles: tiles(nemesis, recap.time_zone.name),
        joke: pickJoke(NEMESIS_JOKES, nemesis),
    }
}
