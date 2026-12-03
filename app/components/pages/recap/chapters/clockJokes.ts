import type { JokeTable } from '../jokes'
import { formatHourOfDay, formatShare } from '../storyFormat'
import type { ClockJokeData } from './clockView'

const MONDAY = 0
const FRIDAY = 4
const SATURDAY = 5
const SUNDAY = 6
const NIGHT_OWL_SHARE = 0.3
const WEEKEND_ONLY_SHARE = 1
const EARLY_FROM = 5
const EARLY_UNTIL = 11
const SHORT_HOURS = 1

export const CLOCK_JOKES: JokeTable<ClockJokeData> = [
    {
        when: data => data.weekendShare >= WEEKEND_ONLY_SHARE,
        line: () => 'Weekends only. A strict schedule.',
    },
    {
        when: data => data.bestWeekday === MONDAY,
        line: () => 'Your biggest day is Monday. A nice way to start your week.',
    },
    {
        when: data => data.bestWeekday === FRIDAY,
        line: () => 'Fridays are for BunnyTrack. Respect.',
    },
    {
        when: data => data.bestWeekday === SATURDAY,
        line: () => 'Saturday is your day. Of course it is.',
    },
    {
        when: data => data.bestWeekday === SUNDAY,
        line: () => 'Sunday is your day. Rest is for the weak.',
    },
    {
        when: data => data.nightShare >= NIGHT_OWL_SHARE,
        line: data => `${formatShare(data.nightShare)} of your hours came after midnight. Sleep is optional for you.`,
    },
    {
        when: data => data.peakHour >= EARLY_FROM && data.peakHour <= EARLY_UNTIL,
        line: data => `Peak hour ${formatHourOfDay(data.peakHour)}. Records before breakfast, nice.`,
    },
    {
        when: data => data.hours < SHORT_HOURS,
        line: data => `A short visit, right around ${formatHourOfDay(data.peakHour)}. We'll take it.`,
    },
]
