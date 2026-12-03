import type { PlayerRecap } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { formatHourOfDay, formatHours, formatShare, formatZoneLabel } from '../storyFormat'
import { DEFAULT_DURATION_MS, SLIDE_PALETTES, type FactTile, type StoryContext, type StorySlide } from '../storyTypes'
import { CLOCK_JOKES } from './clockJokes'

export type ClockMain = {
    hours: number[]
    peakHour: number
    peakLabel: string
    weekday: number[]
    weekdayLabels: string[]
    bestWeekday: { day: number; name: string; hours: string }
    zone: string
}

export type ClockJokeData = {
    hours: number
    peakHour: number
    bestWeekday: number
    nightShare: number
    weekendShare: number
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const WEEKDAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

export function bestWeekday(weekday: number[]): number {
    return weekday.reduce((best, value, day) => (value > weekday[best] ? day : best), 0)
}

export function zoneLine(timeZone: PlayerRecap['time_zone']): string {
    return `All times in ${formatZoneLabel(timeZone)}`
}

export function clockSlide(recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    const clock = recap.chapters.clock
    if (!clock) return null
    const best = bestWeekday(clock.weekday)
    const peakLabel = formatHourOfDay(clock.peak_hour)
    const main: ClockMain = {
        hours: clock.hours,
        peakHour: clock.peak_hour,
        peakLabel,
        weekday: clock.weekday,
        weekdayLabels: WEEKDAYS,
        bestWeekday: { day: best, name: WEEKDAYS_LONG[best], hours: formatHours(clock.weekday[best]) },
        zone: zoneLine(recap.time_zone),
    }
    const tiles: FactTile[] = [
        { label: 'Peak Hour', value: peakLabel },
        { label: 'After Midnight', value: formatShare(clock.night_share) },
        { label: 'Best Day', value: WEEKDAYS_LONG[best] },
        { label: 'Weekends', value: formatShare(clock.weekend_share) },
    ]
    const jokeData: ClockJokeData = {
        hours: clock.hours.reduce((sum, value) => sum + value, 0),
        peakHour: clock.peak_hour,
        bestWeekday: best,
        nightShare: clock.night_share,
        weekendShare: clock.weekend_share,
    }
    return {
        key: 'clock',
        palette: SLIDE_PALETTES.clock,
        durationMs: DEFAULT_DURATION_MS,
        label: 'When You Play',
        lede: [{ text: 'You come alive at ' }, { text: peakLabel, mark: 'accent' }, { text: '.' }],
        main,
        tiles,
        joke: pickJoke(CLOCK_JOKES, jokeData),
    }
}
