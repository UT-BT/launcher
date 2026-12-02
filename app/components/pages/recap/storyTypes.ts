import type { PlayerRecapChapters, SlideKey } from '@/app/utils/api'
import type { ArchetypeMain } from './chapters/archetypeView'
import type { ClanMain } from './chapters/clanView'
import type { ClockMain } from './chapters/clockView'
import type { CrewMain } from './chapters/crewView'
import type { CupMain } from './chapters/cupView'
import type { IntroMain } from './chapters/introView'
import type { MapperMain } from './chapters/mapperView'
import type { MapsMain } from './chapters/mapsView'
import type { NemesisMain } from './chapters/nemesisView'
import type { NoteMain } from './chapters/noteView'
import type { OpeningMain } from './chapters/openingView'
import type { RecordsMain } from './chapters/recordsView'
import type { RivalMain } from './chapters/rivalView'
import type { RunsMain } from './chapters/runsView'
import type { SummaryMain } from './chapters/summaryView'
import type { TimeMain } from './chapters/timeView'
import type { CommunityMain } from './community/communityStoryView'

export type PaletteKey = 'classic' | 'aurum' | 'night' | 'emerald' | 'gold' | 'red' | 'rose' | 'brand'
    | 'silver' | 'teal' | 'amethyst' | 'black'

export type CommunitySlideKey = 'intro' | 'community-numbers' | 'community-map' | 'community-new-maps'
    | 'community-day' | 'community-cup' | 'community-fame' | 'community-summary'

export type StoryKey = SlideKey | CommunitySlideKey

export type StoryLayout = 'landscape' | 'portrait'

export type StoryContext = {
    viewer: 'self' | 'other' | 'anonymous'
    hasOwnRecap: boolean
    today: string
    newestLiveYear: number
    layout: StoryLayout
    reducedMotion: boolean
    web: boolean
}

export type ChapterMain = IntroMain | OpeningMain | TimeMain | ClockMain | MapsMain | RunsMain | RecordsMain
    | NemesisMain | CrewMain | RivalMain | CupMain | ClanMain | MapperMain | ArchetypeMain | NoteMain
    | SummaryMain | CommunityMain

export type LedePart = { text: string; mark?: 'playtime' | 'caps' | 'records' | 'accent' }

export type FactTile = { label: string; value: string; tone?: 'playtime' | 'caps' | 'records' }

export type StorySlide = {
    key: StoryKey
    palette: PaletteKey
    durationMs: number | null
    label: string
    lede: LedePart[]
    main: ChapterMain
    tiles: FactTile[]
    joke: string | null
}

export type SlideProps<M> = {
    slide: StorySlide & { main: M }
    active: boolean
    direction: 1 | -1
    reducedMotion: boolean
    layout: StoryLayout
    onNext(): void
    ctx: StoryContext
}

export type Chapter<K extends keyof PlayerRecapChapters> = NonNullable<PlayerRecapChapters[K]>

export const SLIDE_PALETTES: Readonly<Record<StoryKey, PaletteKey>> = {
    'intro': 'classic',
    'opening': 'classic',
    'time': 'aurum',
    'clock': 'night',
    'maps': 'emerald',
    'runs': 'classic',
    'records': 'gold',
    'nemesis': 'red',
    'crew': 'rose',
    'rival': 'brand',
    'cup': 'silver',
    'clan': 'teal',
    'mapper': 'emerald',
    'archetype': 'amethyst',
    'note': 'black',
    'summary': 'brand',
    'community-numbers': 'brand',
    'community-map': 'emerald',
    'community-new-maps': 'aurum',
    'community-day': 'night',
    'community-cup': 'silver',
    'community-fame': 'gold',
    'community-summary': 'brand',
}

export const DEFAULT_DURATION_MS = 10_000

export const DENSE_DURATION_MS = 14_000

export const MAX_TILES = { landscape: 4, portrait: 2 } as const satisfies Record<StoryLayout, number>

export const NO_RECAP_LINE = "There's no Recap to show here."
