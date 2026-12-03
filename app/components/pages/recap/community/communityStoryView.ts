import { viewToPath } from '@/app/components/navigation/routes'
import type { CommunityRecap, Person } from '@/app/utils/api'
import { SITE_ORIGIN } from '@/app/utils/siteOrigin'
import type { IntroMain } from '../chapters/introView'
import type { SummaryYear } from '../chapters/summaryView'
import { bareMapName } from '../chapters/recordsMapName'
import { pickJoke } from '../jokes'
import { formatCount, formatHours, formatRecapDate } from '../storyFormat'
import {
    DEFAULT_DURATION_MS,
    DENSE_DURATION_MS,
    SLIDE_PALETTES,
    type CommunitySlideKey,
    type FactTile,
    type LedePart,
    type StoryContext,
    type StorySlide,
} from '../storyTypes'
import {
    COMMUNITY_CUP_JOKES,
    COMMUNITY_DAY_JOKES,
    COMMUNITY_FAME_JOKES,
    COMMUNITY_MAP_JOKES,
    COMMUNITY_NEW_MAPS_JOKES,
    COMMUNITY_NUMBERS_JOKES,
} from './communityJokes'

export type CommunityFigure = { key: string; label: string; value: string; tone?: FactTile['tone'] }

export type CommunityNumbersMain = { year: number; figures: CommunityFigure[] }

export type CommunityMapMain = { map: string }

export type CommunityNewMap = { map: string; players: string; author: Person | null }

export type CommunityMapper = { person: Person; hours: string; maps: string }

export type CommunityNewMapsMain = { count: number; top: CommunityNewMap[]; mapper: CommunityMapper | null }

export type CommunityMonth = {
    label: string
    caps: number
    hours: number | null
    capsShare: number
    hoursShare: number | null
    busiest: boolean
}

export type CommunityDayMain = { months: CommunityMonth[]; hours: boolean; busiest: string | null }

export type CommunityMedal = 'gold' | 'silver' | 'bronze'

export type CommunityPodiumPlace = { place: 1 | 2 | 3; medal: CommunityMedal; name: string; members: Person[] }

export type CommunityCupMain = { event: string; podium: CommunityPodiumPlace[] }

export type CommunityFameKey = keyof CommunityRecap['hall_of_fame']

export type CommunityFameRow = { person: Person; value: string }

export type CommunityFameList = { key: CommunityFameKey; title: string; tone?: FactTile['tone']; rows: CommunityFameRow[] }

export type CommunityFameMain = { lists: CommunityFameList[] }

export type CommunitySummaryCta =
    | { kind: 'login'; label: 'Log In to See Yours' }
    | { kind: 'own'; label: 'See Your Own Recap' }

export type CommunitySummaryMain = {
    year: number
    totals: CommunityFigure[]
    link: string
    years: SummaryYear[]
    cta: CommunitySummaryCta | null
}

export type CommunityMain = CommunityNumbersMain | CommunityMapMain | CommunityNewMapsMain | CommunityDayMain
    | CommunityCupMain | CommunityFameMain | CommunitySummaryMain | Pick<CommunitySummaryMain, 'year'>

type CommunitySlide = (recap: CommunityRecap, ctx: StoryContext) => StorySlide | null

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const

const MEDALS: Readonly<Record<1 | 2 | 3, CommunityMedal>> = { 1: 'gold', 2: 'silver', 3: 'bronze' }

const NEW_MAPS_SHOWN = 5

const SUMMARY_TOTALS = 4

const INTRO_LABEL = 'UTBT Recap'

const DECEMBER = 12

export function isCommunityIntroDay(today: string, year: number, newestLiveYear: number): boolean {
    return Number(today.slice(5, 7)) === DECEMBER && year === newestLiveYear
}

const SECTION_LABELS: Readonly<Record<Exclude<CommunitySlideKey, 'intro'>, (year: number) => string>> = {
    'community-numbers': () => 'The Numbers',
    'community-map': () => 'Map of the Year',
    'community-new-maps': () => 'New Maps',
    'community-day': () => 'Busiest Day',
    'community-cup': () => 'World Cup',
    'community-fame': () => 'Hall of Fame',
    'community-summary': year => `That Was ${year}`,
}

function slide(key: Exclude<CommunitySlideKey, 'intro'>, recap: CommunityRecap, parts: Omit<StorySlide, 'key' | 'palette' | 'label' | 'durationMs'> & { durationMs?: number | null }): StorySlide {
    return {
        key,
        palette: SLIDE_PALETTES[key],
        label: SECTION_LABELS[key](recap.year),
        durationMs: DEFAULT_DURATION_MS,
        ...parts,
    }
}

function isPresent<T>(value: T | null | undefined): value is T {
    return value !== null && value !== undefined
}

function counted(count: number, one: string, many: string): string {
    return `${formatCount(count)} ${count === 1 ? one : many}`
}

function wholeHours(hours: number): string {
    return formatCount(Math.round(hours))
}

function person({ id, alias }: Person): Person {
    return { id, alias }
}

export function communityIntroSlide(recap: CommunityRecap, ctx: StoryContext): StorySlide | null {
    if (!isCommunityIntroDay(ctx.today, recap.year, ctx.newestLiveYear)) return null
    const main: IntroMain = { year: recap.year, player: null }
    return { key: 'intro', palette: SLIDE_PALETTES.intro, durationMs: null, label: INTRO_LABEL, lede: [], main, tiles: [], joke: null }
}

function headlineFigures(recap: CommunityRecap): CommunityFigure[] {
    const { totals } = recap
    const figures: (CommunityFigure | null)[] = [
        totals.hours === null ? null : { key: 'hours', label: 'Hours Played', value: wholeHours(totals.hours), tone: 'playtime' },
        { key: 'caps', label: 'Caps', value: formatCount(totals.caps), tone: 'caps' },
        totals.players > 0 ? { key: 'players', label: 'Players With a Recap', value: formatCount(totals.players) } : null,
        totals.world_records > 0 ? { key: 'world_records', label: 'World Records', value: formatCount(totals.world_records), tone: 'records' } : null,
        totals.maps_added > 0 ? { key: 'maps_added', label: 'Maps Added', value: formatCount(totals.maps_added) } : null,
        totals.new_players > 0 ? { key: 'new_players', label: 'New Players', value: formatCount(totals.new_players) } : null,
    ]
    return figures.filter(isPresent)
}

function numbersLede(recap: CommunityRecap): LedePart[] {
    const { hours, caps } = recap.totals
    if (hours !== null) return [{ text: 'UTBT played ' }, { text: `${wholeHours(hours)} hours`, mark: 'playtime' }, { text: ` in ${recap.year}.` }]
    return [{ text: 'UTBT capped ' }, { text: `${formatCount(caps)} times`, mark: 'caps' }, { text: ` in ${recap.year}.` }]
}

export function communityNumbersSlide(recap: CommunityRecap, _ctx: StoryContext): StorySlide | null {
    const { totals } = recap
    const tiles: (FactTile | null)[] = [
        { label: 'Deaths', value: formatCount(totals.deaths) },
        totals.dodges === null ? null : { label: 'Dodges', value: formatCount(totals.dodges) },
        totals.spectating_hours === null ? null : { label: 'Spectating', value: formatHours(totals.spectating_hours), tone: 'playtime' },
        { label: 'Maps Capped', value: formatCount(totals.maps_capped), tone: 'caps' },
    ]
    const main: CommunityNumbersMain = { year: recap.year, figures: headlineFigures(recap) }
    return slide('community-numbers', recap, {
        lede: numbersLede(recap),
        main,
        tiles: tiles.filter(isPresent),
        joke: pickJoke(COMMUNITY_NUMBERS_JOKES, { totals }),
    })
}

export function communityMapSlide(recap: CommunityRecap, _ctx: StoryContext): StorySlide | null {
    const top = recap.map_of_the_year
    if (!top) return null
    const hardest = recap.hardest_map
    const beaten = recap.most_beaten_wr
    const amount: FactTile | null = recap.unit === 'hours'
        ? (isPresent(top.hours) ? { label: 'Hours', value: formatHours(top.hours), tone: 'playtime' } : null)
        : (isPresent(top.caps) ? { label: 'Caps', value: formatCount(top.caps), tone: 'caps' } : null)
    const tiles: (FactTile | null)[] = [
        { label: 'Players', value: formatCount(top.players) },
        amount,
        hardest && hardest.caps > 0
            ? { label: 'Hardest Map', value: `${bareMapName(hardest.map)} · ${formatHours(hardest.hours / hardest.caps)} per cap` }
            : null,
        beaten ? { label: 'Most-Beaten Record', value: `${bareMapName(beaten.map)} · ${counted(beaten.breaks, 'new record', 'new records')}`, tone: 'records' } : null,
    ]
    const main: CommunityMapMain = { map: top.map }
    return slide('community-map', recap, {
        lede: [{ text: 'The Map of ' }, { text: String(recap.year), mark: 'accent' }, { text: '.' }],
        main,
        tiles: tiles.filter(isPresent),
        joke: pickJoke(COMMUNITY_MAP_JOKES, { hardest_map: hardest, most_beaten_wr: beaten }),
    })
}

export function communityNewMapsSlide(recap: CommunityRecap, _ctx: StoryContext): StorySlide | null {
    const { count } = recap.new_maps
    const mapper = recap.top_mapper
    if (count <= 0 && !mapper) return null
    const main: CommunityNewMapsMain = {
        count,
        top: recap.new_maps.top.slice(0, NEW_MAPS_SHOWN).map(entry => ({
            map: entry.map,
            players: counted(entry.players, 'player', 'players'),
            author: entry.author ? person(entry.author) : null,
        })),
        mapper: mapper ? { person: person(mapper), hours: formatHours(mapper.others_hours), maps: counted(mapper.maps, 'map', 'maps') } : null,
    }
    const lede: LedePart[] = count > 0
        ? [{ text: counted(count, 'new map', 'new maps'), mark: 'accent' }, { text: ` landed in ${recap.year}.` }]
        : [{ text: 'The mapper of the year.' }]
    return slide('community-new-maps', recap, {
        durationMs: DENSE_DURATION_MS,
        lede,
        main,
        tiles: [],
        joke: pickJoke(COMMUNITY_NEW_MAPS_JOKES, { count, window: recap.window }),
    })
}

function share(value: number, peak: number): number {
    return peak > 0 ? Math.round((value / peak) * 1000) / 1000 : 0
}

function utcDate(date: string, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00:00Z`))
}

function longDate(date: string): string {
    return utcDate(date, { weekday: 'long', month: 'long', day: 'numeric' })
}

function weekdayOf(date: string): string {
    return utcDate(date, { weekday: 'long' })
}

export function communityDaySlide(recap: CommunityRecap, _ctx: StoryContext): StorySlide | null {
    const caps = recap.months.caps
    const hours = recap.months.hours
    if (!caps.some(value => value > 0)) return null
    const day = recap.busiest_day
    const busiestMonth = day ? Number(day.date.slice(5, 7)) - 1 : -1
    const capsPeak = Math.max(...caps)
    const hoursPeak = hours ? Math.max(...hours) : 0
    const months: CommunityMonth[] = MONTHS.map((label, index) => ({
        label,
        caps: caps[index] ?? 0,
        hours: hours ? hours[index] ?? 0 : null,
        capsShare: share(caps[index] ?? 0, capsPeak),
        hoursShare: hours ? share(hours[index] ?? 0, hoursPeak) : null,
        busiest: index === busiestMonth,
    }))
    const main: CommunityDayMain = { months, hours: hours !== null, busiest: day ? formatRecapDate(day.date) : null }
    const dayAmount: FactTile | null = !day ? null
        : isPresent(day.hours) ? { label: 'That Day', value: formatHours(day.hours), tone: 'playtime' }
        : isPresent(day.caps) ? { label: 'That Day', value: counted(day.caps, 'cap', 'caps'), tone: 'caps' }
        : null
    const tiles: (FactTile | null)[] = [dayAmount, day ? { label: 'Players', value: formatCount(day.players) } : null]
    return slide('community-day', recap, {
        lede: day
            ? [{ text: 'The busiest day was ' }, { text: longDate(day.date), mark: 'accent' }, { text: '.' }]
            : [{ text: 'Month by month.' }],
        main,
        tiles: tiles.filter(isPresent),
        joke: pickJoke(COMMUNITY_DAY_JOKES, { weekday: day ? weekdayOf(day.date) : null }),
    })
}

export function communityCupSlide(recap: CommunityRecap, _ctx: StoryContext): StorySlide | null {
    const cup = recap.cup
    if (!cup || cup.podium.length === 0) return null
    const podium: CommunityPodiumPlace[] = [...cup.podium]
        .sort((a, b) => a.place - b.place)
        .map(entry => ({ place: entry.place, medal: MEDALS[entry.place], name: entry.team.name, members: entry.team.members.map(person) }))
    const champion = podium[0]
    const main: CommunityCupMain = { event: cup.event.name, podium }
    return slide('community-cup', recap, {
        durationMs: DENSE_DURATION_MS,
        lede: champion.place === 1
            ? [{ text: champion.name, mark: 'accent' }, { text: ` won the ${cup.event.name}.` }]
            : [{ text: cup.event.name }, { text: '.' }],
        main,
        tiles: [],
        joke: pickJoke(COMMUNITY_CUP_JOKES, { medallists: podium.reduce((sum, entry) => sum + entry.members.length, 0) }),
    })
}

const FAME_LISTS: readonly { key: CommunityFameKey; title: string; tone?: FactTile['tone']; format: (value: number) => string }[] = [
    { key: 'hours', title: 'Hours', tone: 'playtime', format: formatHours },
    { key: 'caps', title: 'Caps', tone: 'caps', format: formatCount },
    { key: 'world_records', title: 'World Records', tone: 'records', format: formatCount },
    { key: 'maps', title: 'Maps Capped', format: formatCount },
]

export function communityFameSlide(recap: CommunityRecap, _ctx: StoryContext): StorySlide | null {
    const lists: CommunityFameList[] = FAME_LISTS
        .map(({ key, title, tone, format }) => ({
            key,
            title,
            tone,
            rows: recap.hall_of_fame[key].slice(0, 3).map(entry => ({ person: person(entry), value: format(entry.value) })),
        }))
        .filter(list => list.rows.length > 0)
    if (lists.length === 0) return null
    const main: CommunityFameMain = { lists }
    return slide('community-fame', recap, {
        durationMs: DENSE_DURATION_MS,
        lede: [{ text: 'The ' }, { text: String(recap.year), mark: 'accent' }, { text: ' Hall of Fame.' }],
        main,
        tiles: [],
        joke: pickJoke(COMMUNITY_FAME_JOKES, { topMaps: recap.hall_of_fame.maps[0]?.value ?? null }),
    })
}

function summaryTotals(recap: CommunityRecap): CommunityFigure[] {
    const { totals } = recap
    const figures: (CommunityFigure | null)[] = [
        totals.hours === null ? null : { key: 'hours', label: 'Hours', value: wholeHours(totals.hours), tone: 'playtime' },
        { key: 'caps', label: 'Caps', value: formatCount(totals.caps), tone: 'caps' },
        { key: 'players', label: 'Players', value: formatCount(totals.players) },
        { key: 'world_records', label: 'World Records', value: formatCount(totals.world_records), tone: 'records' },
        { key: 'maps_capped', label: 'Maps Capped', value: formatCount(totals.maps_capped) },
    ]
    return figures.filter(isPresent).slice(0, SUMMARY_TOTALS)
}

function summaryYears(recap: CommunityRecap): SummaryYear[] {
    const years = [...new Set([...recap.years, recap.year])].sort((a, b) => b - a)
    if (years.length < 2) return []
    return years.map(year => ({ year, current: year === recap.year }))
}

function summaryCta(ctx: StoryContext): CommunitySummaryCta | null {
    if (ctx.viewer === 'anonymous') return { kind: 'login', label: 'Log In to See Yours' }
    return ctx.hasOwnRecap ? { kind: 'own', label: 'See Your Own Recap' } : null
}

export function communitySummarySlide(recap: CommunityRecap, ctx: StoryContext): StorySlide {
    const main: CommunitySummaryMain = {
        year: recap.year,
        totals: summaryTotals(recap),
        link: SITE_ORIGIN + viewToPath('recap-year', { year: recap.year }),
        years: summaryYears(recap),
        cta: summaryCta(ctx),
    }
    return slide('community-summary', recap, {
        durationMs: null,
        lede: [{ text: "That was UTBT's " }, { text: String(recap.year), mark: 'accent' }, { text: '.' }],
        main,
        tiles: [],
        joke: null,
    })
}

const COMMUNITY_SLIDES: readonly CommunitySlide[] = [
    communityIntroSlide,
    communityNumbersSlide,
    communityMapSlide,
    communityNewMapsSlide,
    communityDaySlide,
    communityCupSlide,
    communityFameSlide,
]

export function communityStory(recap: CommunityRecap, ctx: StoryContext): StorySlide[] {
    const slides = COMMUNITY_SLIDES
        .map(build => build(recap, ctx))
        .filter(isPresent)
    return [...slides, communitySummarySlide(recap, ctx)]
}
