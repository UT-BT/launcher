import type { JokeTable } from '../jokes'
import { formatCount, formatRecapDate } from '../storyFormat'
import type { OpeningJokeData } from './openingView'

const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November',
    'December']

const HABIT_SHARE = 0.5
const LONG_DAY_HOURS = 8
const BIG_CAPS_DAY = 20
const SHORT_DAYS = 3

export function gapMonth(months: number[]): number | null {
    const first = months.findIndex(value => value > 0)
    const last = months.findLastIndex(value => value > 0)
    if (first < 0) return null
    const gap = months.findIndex((value, month) => month > first && month < last && value === 0)
    return gap < 0 ? null : gap
}

export const OPENING_JOKES: JokeTable<OpeningJokeData> = [
    {
        when: data => gapMonth(data.months) !== null,
        line: data => `${MONTHS_LONG[gapMonth(data.months) ?? 0]}: zero ${data.unit}. Hope you enjoyed your holiday :)`,
    },
    {
        when: data => data.daysInWindow > 0 && data.daysPlayed / data.daysInWindow >= HABIT_SHARE,
        line: data => `You showed up on ${formatCount(data.daysPlayed)} of ${formatCount(data.daysInWindow)} days. This is becoming an addiction :)`,
    },
    {
        when: data => data.unit === 'hours' && (data.busiest?.value ?? 0) >= LONG_DAY_HOURS,
        line: data => `${data.busiest?.value} hours on ${formatRecapDate(data.busiest?.date ?? '')} alone! We hope you hydrated & stretched.`,
    },
    {
        when: data => data.unit === 'caps' && (data.busiest?.value ?? 0) >= BIG_CAPS_DAY,
        line: data => `${formatCount(data.busiest?.value ?? 0)} caps on ${formatRecapDate(data.busiest?.date ?? '')} alone. Your keyboard deserves a rest, and so do you :)`,
    },
    {
        when: data => data.daysPlayed === 1,
        line: () => 'One day on the servers. Short, but it counts.',
    },
    {
        when: data => data.daysPlayed > 1 && data.daysPlayed <= SHORT_DAYS,
        line: data => `${data.daysPlayed} days on the servers. Short, but they count.`,
    },
]
