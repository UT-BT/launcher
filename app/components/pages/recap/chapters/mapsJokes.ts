import type { RecapUnit } from '@/app/utils/api'
import type { JokeTable } from '../jokes'
import { formatCount, formatHours } from '../storyFormat'
import type { Chapter } from '../storyTypes'
import { bareMapName, formatDifficulty, plural } from './mapsName'

export type MapsJokeData = { maps: Chapter<'maps'>; unit: RecapUnit; first: Chapter<'maps'>['top'][number] }

const HIGH_DIFFICULTY = 7
const BIG_EFFORT_HOURS_PER_CAP = 5
const RENT_HOURS = 20

export const MAPS_JOKES: JokeTable<MapsJokeData> = [
    {
        when: ({ maps }) => !!maps.new_releases && maps.new_releases.total >= 2 && maps.new_releases.capped >= maps.new_releases.total,
        line: ({ maps }) => `All ${formatCount(maps.new_releases!.total)} new maps of the year, capped. Completionist.`,
    },
    {
        when: ({ maps }) => !!maps.difficulty && maps.difficulty.average >= HIGH_DIFFICULTY,
        line: ({ maps }) => `Average difficulty ${formatDifficulty(maps.difficulty!.average)}. You don't do easy.`,
    },
    {
        when: ({ maps }) => !!maps.hardest_earned && maps.hardest_earned.caps > 0
            && maps.hardest_earned.hours / maps.hardest_earned.caps >= BIG_EFFORT_HOURS_PER_CAP,
        line: ({ maps }) => {
            const earned = maps.hardest_earned!
            return `${formatHours(earned.hours)} on ${bareMapName(earned.map)} for ${plural(formatCount(earned.caps), earned.caps, 'cap')}. Worth every minute.`
        },
    },
    {
        when: ({ unit, first }) => unit === 'caps' && first.caps > 0,
        line: ({ first }) => `${plural(formatCount(first.caps), first.caps, 'cap')} on ${bareMapName(first.map)} alone. Nobody timed it, and that's still a lot.`,
    },
    {
        when: ({ unit, first }) => unit === 'hours' && first.hours >= RENT_HOURS,
        line: ({ first }) => `${formatHours(first.hours)} on ${bareMapName(first.map)}. At this point it should pay you rent.`,
    },
]
