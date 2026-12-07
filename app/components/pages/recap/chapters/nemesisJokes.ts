import { formatCount, formatHours } from '../storyFormat'
import type { JokeTable } from '../jokes'
import type { Chapter } from '../storyTypes'
import { bareMapName } from './recordsMapName'

export const FEW_NEMESIS_DEATHS = 25

export const TOP_HOURS_RANK = 3

export function times(count: number): string {
    return count === 1 ? 'once' : `${formatCount(count)} times`
}

export const NEMESIS_JOKES: JokeTable<Chapter<'nemesis'>> = [
    {
        when: nemesis => nemesis.deaths <= FEW_NEMESIS_DEATHS,
        line: nemesis => `Your nemesis only got you ${times(nemesis.deaths)}. Barely a rivalry.`,
    },
    {
        when: nemesis => nemesis.hours_rank !== undefined && nemesis.hours_rank > 0 && nemesis.hours_rank <= TOP_HOURS_RANK,
        line: nemesis => `It's also your #${nemesis.hours_rank} map by hours. You keep going back for more.`,
    },
    {
        when: nemesis => nemesis.unbeaten !== undefined,
        line: nemesis => `${formatHours(nemesis.unbeaten?.hours ?? 0)} on ${bareMapName(nemesis.unbeaten?.map ?? '')} and you still haven't capped? 1–0 to ${bareMapName(nemesis.unbeaten?.map ?? '')}.`,
    },
]
