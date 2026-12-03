import type { Person, PlayerRecap } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { formatCount, formatHours } from '../storyFormat'
import { DEFAULT_DURATION_MS, SLIDE_PALETTES, type FactTile, type StoryContext, type StorySlide } from '../storyTypes'
import { CREW_JOKES } from './crewJokes'

export type CrewTop = Person & { hours: string }

export type CrewMate = Person & { hours: string; rank: number }

export type CrewMain = {
    top: CrewTop
    mates: CrewMate[]
    beats: string | null
}

const CREW_SIZE = 5

const HOURS = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

const PARTNER_LABELS = ['Team-run partner', 'Next in line'] as const

function plural(count: number, word: string): string {
    return `${formatCount(count)} ${word}${count === 1 ? '' : 's'}`
}

export function crewSlide(recap: PlayerRecap, ctx: StoryContext): StorySlide | null {
    const crew = recap.chapters.crew
    const [first, ...rest] = crew?.together.slice(0, CREW_SIZE) ?? []
    if (!crew || !first) return null

    const partnerTiles: FactTile[] = crew.partners.slice(0, PARTNER_LABELS.length).map((partner, position) => ({
        label: `${PARTNER_LABELS[position]} · ${plural(partner.runs, 'run')}`,
        value: partner.alias,
    }))
    const beatsShare = Math.floor(crew.together_beats_pct)
    const metTile: FactTile[] = ctx.layout === 'portrait' ? [] : [{ label: 'Players met', value: formatCount(crew.met) }]

    const main: CrewMain = {
        top: { id: first.id, alias: first.alias, hours: HOURS.format(first.hours) },
        mates: rest.map((person, position) => ({
            id: person.id,
            alias: person.alias,
            hours: formatHours(person.hours),
            rank: position + 2,
        })),
        beats: beatsShare > 0
            ? `That's more than ${formatCount(beatsShare)}% of players played all year, on their own.`
            : null,
    }

    return {
        key: 'crew',
        palette: SLIDE_PALETTES.crew,
        durationMs: DEFAULT_DURATION_MS,
        label: 'Your crew',
        lede: [
            { text: 'You shared a server with ' },
            { text: plural(crew.met, 'player'), mark: 'accent' },
            { text: '.' },
        ],
        main,
        tiles: [...partnerTiles, ...metTile],
        joke: pickJoke(CREW_JOKES, crew),
    }
}
