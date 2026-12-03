import type { Person, PlayerRecap } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { formatCount } from '../storyFormat'
import { DEFAULT_DURATION_MS, SLIDE_PALETTES, type StoryContext, type StoryLayout, type StorySlide } from '../storyTypes'
import { RIVAL_JOKES } from './rivalJokes'

export type RivalSide = Person & { score: string; caption: string }

export type RivalGround = { map: string; prefix: string; name: string }

export type RivalMain = {
    me: RivalSide
    them: RivalSide
    maps: RivalGround[]
}

const MAX_GROUNDS: Readonly<Record<StoryLayout, number>> = { landscape: 6, portrait: 4 }

const MAP_PREFIX = /^(CTF-BT-|CTF-)/i

function ground(map: string): RivalGround {
    const prefix = map.match(MAP_PREFIX)?.[0] ?? ''
    return { map, prefix: prefix.replace(/-$/, ''), name: map.slice(prefix.length) || map }
}

export function rivalSlide(recap: PlayerRecap, ctx: StoryContext): StorySlide | null {
    const rival = recap.chapters.rival
    if (!rival) return null
    const exchanges = rival.took + rival.lost

    const main: RivalMain = {
        me: { id: recap.player.id, alias: recap.player.alias, score: formatCount(rival.took), caption: 'taken from them' },
        them: { id: rival.person.id, alias: rival.person.alias, score: formatCount(rival.lost), caption: 'taken from you' },
        maps: rival.maps.slice(0, MAX_GROUNDS[ctx.layout]).map(ground),
    }

    return {
        key: 'rival',
        palette: SLIDE_PALETTES.rival,
        durationMs: DEFAULT_DURATION_MS,
        label: 'Your rival',
        lede: [
            { text: 'You and ' },
            { text: rival.person.alias, mark: 'accent' },
            { text: ` traded world records ${formatCount(exchanges)} ${exchanges === 1 ? 'time' : 'times'}.` },
        ],
        main,
        tiles: [],
        joke: pickJoke(RIVAL_JOKES, { ...rival, year: recap.year }),
    }
}
