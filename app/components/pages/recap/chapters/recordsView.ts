import type { Person, PlayerRecap } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { formatCount } from '../storyFormat'
import {
    DENSE_DURATION_MS,
    MAX_TILES,
    SLIDE_PALETTES,
    type Chapter,
    type FactTile,
    type LedePart,
    type StoryContext,
    type StorySlide,
} from '../storyTypes'
import { RECORDS_JOKES } from './recordsJokes'
import { bareMapName, counted, formatGap, mapLabel, type MapLabel } from './recordsMapName'

export type MedalTier = 'champion' | 'gold' | 'silver' | 'bronze'

export type RecordsPersonRow = {
    role: 'taken' | 'partner' | 'miss'
    label: string
    person: Person
    value: string
    detail?: string
}

export type RecordsMain = {
    year: number
    total: string
    counts: { label: string; value: string }[]
    medals: { tier: MedalTier; count: string }[]
    reign: (MapLabel & { days: string; status: string }) | null
    people: RecordsPersonRow[]
}

type Records = Chapter<'records'>

const MEDAL_TIERS: readonly MedalTier[] = ['champion', 'gold', 'silver', 'bronze']

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function lede(records: Records): LedePart[] {
    const maps = records.solo_maps + records.team_maps
    return [
        { text: counted(records.solo + records.team, 'world record', 'world records'), mark: 'records' },
        { text: maps === 1 ? ' on 1 map.' : ` on ${formatCount(maps)} different maps.` },
    ]
}

function bestMonth(months: number[]): FactTile | null {
    const peak = Math.max(0, ...months)
    if (peak <= 0) return null
    const month = MONTHS[months.indexOf(peak)]
    return month ? { label: 'Best month', value: `${formatCount(peak)} in ${month}`, tone: 'records' } : null
}

function tiles(records: Records): FactTile[] {
    const candidates: (FactTile | null)[] = [
        records.standing_held > 0 ? { label: 'Still yours', value: formatCount(records.standing_held), tone: 'records' } : null,
        bestMonth(records.months),
    ]
    return candidates.filter((tile): tile is FactTile => tile !== null).slice(0, MAX_TILES.landscape)
}

function people(records: Records): RecordsPersonRow[] {
    const rows: RecordsPersonRow[] = []
    const taken = records.taken_from[0]
    if (taken && taken.n > 0) {
        rows.push({ role: 'taken', label: 'Took the most from', person: { id: taken.id, alias: taken.alias }, value: counted(taken.n, 'WR', 'WRs') })
    }
    const partner = records.partner
    if (partner && partner.n > 0) {
        rows.push({ role: 'partner', label: 'Record partner', person: { id: partner.id, alias: partner.alias }, value: counted(partner.n, 'team WR', 'team WRs') })
    }
    const miss = records.closest_miss
    if (miss) {
        rows.push({ role: 'miss', label: 'Closest miss', person: miss.holder, value: formatGap(miss.gap, 's'), detail: `on ${bareMapName(miss.map)}` })
    }
    return rows
}

function main(records: Records, year: number): RecordsMain {
    const reign = records.longest_reign
    return {
        year,
        total: formatCount(records.solo + records.team),
        counts: [
            { label: 'Solo', value: formatCount(records.solo) },
            { label: 'Team', value: formatCount(records.team) },
        ],
        medals: MEDAL_TIERS.map(tier => ({ tier, count: formatCount(records.medals[tier]) })),
        reign: reign
            ? { ...mapLabel(reign.map), days: reign.days < 1 ? 'Under a day' : counted(reign.days, 'day', 'days'), status: reign.ongoing ? 'and counting' : 'at the top' }
            : null,
        people: people(records),
    }
}

export function recordsSlide(recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    const records = recap.chapters.records
    if (!records || records.solo + records.team <= 0) return null
    return {
        key: 'records',
        palette: SLIDE_PALETTES.records,
        durationMs: DENSE_DURATION_MS,
        label: 'World records',
        lede: lede(records),
        main: main(records, recap.year),
        tiles: tiles(records),
        joke: pickJoke(RECORDS_JOKES, records),
    }
}
