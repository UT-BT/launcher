import type { ArchetypeKey, PlayerRecap } from '@/app/utils/api'
import { pickJoke, type JokeTable } from '../jokes'
import { formatCapTime, formatCount, formatHourOfDay, formatShare } from '../storyFormat'
import { bareMapName } from './mapsName'

type Roast = {
    lines: JokeTable<PlayerRecap>
    plain: string
}

const TOP_MAPS = 3

const SMALLEST_SHARE = 0.01

function counted(value: number, singular: string, plural = `${singular}s`): string {
    return `${formatCount(value)} ${value === 1 ? singular : plural}`
}

function wholeHours(hours: number): number {
    return Math.round(hours)
}

function topMapsShare({ chapters: { time, maps } }: PlayerRecap): { share: number; count: number; first: string } | null {
    const top = maps?.top.slice(0, TOP_MAPS).filter(entry => entry.hours > 0) ?? []
    if (!time || time.hours <= 0 || top.length === 0) return null
    const share = Math.min(1, top.reduce((sum, entry) => sum + entry.hours, 0) / time.hours)
    return share >= SMALLEST_SHARE ? { share, count: top.length, first: bareMapName(top[0].map) } : null
}

function recordsSet({ chapters: { records } }: PlayerRecap): number {
    return records ? records.solo + records.team : 0
}

function glowUpTrip({ map, from, to }: { map: string; from: number; to: number }): string {
    return `${bareMapName(map)} went from ${formatCapTime(from)} to ${formatCapTime(to)}`
}

const PLAIN_GRINDER = 'You logged on, and then you kept logging on.'
const RENT = 'The servers should start charging you rent.'
const COLLECTOR = "You don't play maps, you own them."
const TO_DO = 'The mapvote is your to-do list.'
const SLEEP = 'Who needs sleep?'
const COMPANY = 'You came for the runs and stayed for the company'
const TOGETHER = 'Why cap alone when you can cap together?'
const PLAYGROUND = 'You build the playground. Everyone else just plays in it.'
const PAST_YOU = 'Past you never stood a chance.'
const WEEKDAYS = 'Weekdays are for resting up.'

export const ARCHETYPE_ROASTS: Readonly<Record<ArchetypeKey, Roast>> = {
    grinder: {
        lines: [
            {
                when: ({ chapters: { time, opening } }) => !!time && wholeHours(time.hours) > 0 && !!opening && opening.days_played > 0,
                line: ({ chapters: { time, opening } }) => `${counted(wholeHours(time!.hours), 'hour')} over ${counted(opening!.days_played, 'day')}. ${RENT}`,
            },
        ],
        plain: PLAIN_GRINDER,
    },
    record_hunter: {
        lines: [
            {
                when: recap => recordsSet(recap) > 0,
                line: recap => `${counted(recordsSet(recap), 'world record')} this year. ${COLLECTOR}`,
            },
        ],
        plain: COLLECTOR,
    },
    explorer: {
        lines: [
            {
                when: ({ chapters: { maps } }) => !!maps && maps.capped > 0 && maps.first_time > 0,
                line: ({ chapters: { maps } }) => `${counted(maps!.capped, 'map')} capped, ${formatCount(maps!.first_time)} of them for the first time. ${TO_DO}`,
            },
            {
                when: ({ chapters: { maps } }) => !!maps && maps.capped > 0,
                line: ({ chapters: { maps } }) => `${counted(maps!.capped, 'map')} capped. ${TO_DO}`,
            },
        ],
        plain: TO_DO,
    },
    specialist: {
        lines: [
            {
                when: recap => topMapsShare(recap) !== null,
                line: recap => {
                    const { share, count, first } = topMapsShare(recap)!
                    const where = count === 1 ? 'one map' : `just ${count} maps`
                    return `${formatShare(share)} of your hours went to ${where}. You could run ${first} with your eyes closed.`
                },
            },
        ],
        plain: 'You found your maps, and you stayed.',
    },
    night_owl: {
        lines: [
            {
                when: ({ chapters: { clock } }) => !!clock && clock.night_share >= SMALLEST_SHARE,
                line: ({ chapters: { clock } }) => `${formatShare(clock!.night_share)} of your hours came after midnight, and your busiest hour was ${formatHourOfDay(clock!.peak_hour)}. ${SLEEP}`,
            },
        ],
        plain: 'Your best runs happen while the rest of the world sleeps.',
    },
    social_butterfly: {
        lines: [
            {
                when: ({ chapters: { crew } }) => !!crew && crew.met > 0 && wholeHours(crew.together[0]?.hours ?? 0) > 0,
                line: ({ chapters: { crew } }) => {
                    const top = crew!.together[0]
                    return `${COMPANY}: ${counted(crew!.met, 'person', 'people')} shared a server with you, and ${formatCount(wholeHours(top.hours))} of your hours were with ${top.alias}.`
                },
            },
            {
                when: ({ chapters: { crew } }) => !!crew && crew.met > 0,
                line: ({ chapters: { crew } }) => `${COMPANY}: ${counted(crew!.met, 'person', 'people')} shared a server with you.`,
            },
        ],
        plain: `${COMPANY}.`,
    },
    team_player: {
        lines: [
            {
                when: ({ chapters: { runs } }) => !!runs && runs.team > 0 && runs.caps > 0,
                line: ({ chapters: { runs } }) => `${counted(runs!.team, 'team cap')} out of ${formatCount(runs!.caps)}. ${TOGETHER}`,
            },
        ],
        plain: TOGETHER,
    },
    architect: {
        lines: [
            {
                when: ({ chapters: { mapper } }) => !!mapper && mapper.players > 0 && wholeHours(mapper.others_hours) > 0,
                line: ({ chapters: { mapper } }) => `${counted(mapper!.players, 'player')} spent ${counted(wholeHours(mapper!.others_hours), 'hour')} on your maps. ${PLAYGROUND}`,
            },
        ],
        plain: PLAYGROUND,
    },
    glow_up: {
        lines: [
            {
                when: ({ chapters: { runs } }) => !!runs?.glow_up && runs.old_pbs_beaten > 0,
                line: ({ chapters: { runs } }) => `${counted(runs!.old_pbs_beaten, 'old personal best')} beaten, and ${glowUpTrip(runs!.glow_up!)}. ${PAST_YOU}`,
            },
            {
                when: ({ chapters: { runs } }) => !!runs && runs.old_pbs_beaten > 0,
                line: ({ chapters: { runs } }) => `${counted(runs!.old_pbs_beaten, 'old personal best')} beaten. ${PAST_YOU}`,
            },
            {
                when: ({ chapters: { runs } }) => !!runs?.glow_up,
                line: ({ chapters: { runs } }) => `${glowUpTrip(runs!.glow_up!)}. ${PAST_YOU}`,
            },
        ],
        plain: PAST_YOU,
    },
    weekend_warrior: {
        lines: [
            {
                when: ({ chapters: { clock } }) => !!clock && clock.weekend_share >= SMALLEST_SHARE,
                line: ({ chapters: { clock } }) => `${formatShare(clock!.weekend_share)} of your hours landed on a Saturday or Sunday. ${WEEKDAYS}`,
            },
        ],
        plain: WEEKDAYS,
    },
}

export function roastFor(recap: PlayerRecap, key: ArchetypeKey): string {
    const roast = ARCHETYPE_ROASTS[key]
    return pickJoke(roast.lines, recap) ?? roast.plain
}
