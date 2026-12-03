import type { JokeTable } from '../jokes'
import { formatCount } from '../storyFormat'
import type { TimeJokeData } from './timeView'

const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November',
    'December']

const DECIMAL = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

const PART_TIME_HOURS = 30
const SLOW_GRIND_MINUTES = 120
const FAST_GRIND_MINUTES = 5
const BIG_GROWTH = 3

export const TIME_JOKES: JokeTable<TimeJokeData> = [
    {
        when: data => data.months[data.peakMonth] >= PART_TIME_HOURS,
        line: data => `${MONTHS_LONG[data.peakMonth]} alone: ${DECIMAL.format(data.months[data.peakMonth])} hours. That's a full-time job!`,
    },
    {
        when: data => data.grindMinutesPerCap !== null && data.grindMinutesPerCap >= SLOW_GRIND_MINUTES,
        line: data => `${DECIMAL.format((data.grindMinutesPerCap ?? 0) / 60)} hours of playing for every cap. Persistence is a virtue.`,
    },
    {
        when: data => data.grindMinutesPerCap !== null && data.grindMinutesPerCap <= FAST_GRIND_MINUTES,
        line: data => `A cap every ${data.grindMinutesPerCap === 1 ? 'minute' : `${formatCount(data.grindMinutesPerCap ?? 0)} minutes`}. No time wasted.`,
    },
    {
        when: data => data.spectatingHours > data.hours,
        line: data => `${DECIMAL.format(data.spectatingHours)} hours spectating, more than you played. Learning, lurking, or stealing runs?`,
    },
    {
        when: data => data.growth !== null && data.growth >= BIG_GROWTH,
        line: data => `${DECIMAL.format(data.growth ?? 0)}× your ${data.previousYear}. We're happy to have you.`,
    },
    {
        when: data => data.hours < 1,
        line: data => `${formatCount(Math.max(1, Math.round(data.hours * 60)))} minutes on the clock. Every run starts somewhere.`,
    },
]
