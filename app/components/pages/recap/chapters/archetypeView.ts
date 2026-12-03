import type { ArchetypeKey, PlayerRecap } from '@/app/utils/api'
import { ARCHETYPE_NAMES } from '../badges/badges'
import { formatCount } from '../storyFormat'
import { DEFAULT_DURATION_MS, SLIDE_PALETTES, type StoryContext, type StorySlide } from '../storyTypes'
import { roastFor } from './archetypeJokes'

export type ArchetypeTrait = {
    key: ArchetypeKey
    name: string
    topPct: string
    share: number
}

export type ArchetypeMain = {
    archetype: ArchetypeKey
    name: string
    roast: string
    traits: ArchetypeTrait[]
}

const SHOWN_TRAITS = 3

function traitName(key: ArchetypeKey): string {
    return ARCHETYPE_NAMES[key].replace(/^The /, '')
}

export function archetypeSlide(recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    const archetype = recap.chapters.archetype
    if (!archetype) return null

    const traits = [...archetype.traits]
        .sort((a, b) => a.top_pct - b.top_pct)
        .slice(0, SHOWN_TRAITS)
        .map(trait => ({
            key: trait.key,
            name: traitName(trait.key),
            topPct: `Top ${formatCount(trait.top_pct)}%`,
            share: Math.min(100, Math.max(0, 100 - trait.top_pct)) / 100,
        }))

    const main: ArchetypeMain = {
        archetype: archetype.key,
        name: ARCHETYPE_NAMES[archetype.key],
        roast: roastFor(recap, archetype.key),
        traits,
    }

    return {
        key: 'archetype',
        palette: SLIDE_PALETTES.archetype,
        durationMs: DEFAULT_DURATION_MS,
        label: 'Your Player Type',
        lede: [],
        main,
        tiles: [],
        joke: null,
    }
}
