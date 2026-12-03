import type { CommunityRecap } from '@/app/utils/api'
import type { JokeTable } from '../jokes'
import { formatCount } from '../storyFormat'
import { bareMapName } from '../chapters/recordsMapName'

const DAY_MS = 86_400_000

export type CommunityNumbersJokeData = { totals: CommunityRecap['totals'] }

export const COMMUNITY_NUMBERS_JOKES: JokeTable<CommunityNumbersJokeData> = [
    {
        when: ({ totals }) => totals.caps > 0 && totals.deaths / totals.caps >= 2,
        line: ({ totals }) => `About ${formatCount(Math.round(totals.deaths / totals.caps))} deaths for every cap. Character building.`,
    },
    {
        when: ({ totals }) => totals.dodges !== null && totals.dodges >= 1000,
        line: ({ totals }) => `${formatCount(totals.dodges ?? 0)} dodges. Would somebody think of the keyboards?!`,
    },
]

export type CommunityMapJokeData = Pick<CommunityRecap, 'hardest_map' | 'most_beaten_wr'>

export const COMMUNITY_MAP_JOKES: JokeTable<CommunityMapJokeData> = [
    {
        when: ({ hardest_map }) => !!hardest_map && hardest_map.hours >= 10,
        line: ({ hardest_map }) => {
            const map = hardest_map!
            return `${bareMapName(map.map)} took ${formatCount(map.hours)} hours and only had ${formatCount(map.caps)} caps. Brutal.`
        },
    },
    {
        when: ({ most_beaten_wr }) => !!most_beaten_wr && most_beaten_wr.breaks >= 3,
        line: ({ most_beaten_wr }) => `${bareMapName(most_beaten_wr!.map)}'s record changed hands ${formatCount(most_beaten_wr!.breaks)} times. Slippery bugger.`,
    },
]

export type CommunityNewMapsJokeData = { count: number; window: CommunityRecap['window'] }

function windowDays(window: CommunityRecap['window']): number {
    return Math.max(1, Math.round((Date.parse(window.end) - Date.parse(window.start)) / DAY_MS))
}

function daysPerMap(count: number, window: CommunityRecap['window']): number {
    return Math.round(windowDays(window) / count)
}

export const COMMUNITY_NEW_MAPS_JOKES: JokeTable<CommunityNewMapsJokeData> = [
    {
        when: ({ count, window }) => count > windowDays(window),
        line: () => 'More than one new map a day. The mappers never sleep.',
    },
    {
        when: ({ count, window }) => count >= 2 && daysPerMap(count, window) <= 31,
        line: ({ count, window }) => {
            const days = daysPerMap(count, window)
            return days === 1 ? "That's a new map every day." : `That's a new map every ${formatCount(days)} days.`
        },
    },
]

export type CommunityDayJokeData = { weekday: string | null }

export const COMMUNITY_DAY_JOKES: JokeTable<CommunityDayJokeData> = [
    {
        when: ({ weekday }) => weekday === 'Saturday' || weekday === 'Sunday',
        line: ({ weekday }) => `A ${weekday}, of course.`,
    },
    {
        when: ({ weekday }) => weekday !== null,
        line: ({ weekday }) => `A ${weekday}. Somebody skipped work.`,
    },
]

export type CommunityCupJokeData = { medallists: number }

export const COMMUNITY_CUP_JOKES: JokeTable<CommunityCupJokeData> = [
    {
        when: ({ medallists }) => medallists >= 2,
        line: ({ medallists }) => `${formatCount(medallists)} players went home with a title and medal.`,
    },
]

export type CommunityFameJokeData = { topMaps: number | null }

export const COMMUNITY_FAME_JOKES: JokeTable<CommunityFameJokeData> = [
    {
        when: ({ topMaps }) => topMaps !== null && topMaps >= 100,
        line: ({ topMaps }) => `${formatCount(topMaps ?? 0)} different maps capped by one player. Some people collect stamps, others collect maps.`,
    },
]
