import type { PlayerRecap } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { formatCapTime, formatCount, formatHours, formatRecapClock, formatRecapDate } from '../storyFormat'
import { DEFAULT_DURATION_MS, SLIDE_PALETTES, type Chapter, type FactTile, type StoryContext, type StorySlide } from '../storyTypes'
import { OPENING_JOKES } from './openingJokes'

export type CalendarLevel = 0 | 1 | 2 | 3 | 4

export type CalendarDay = {
    date: string
    column: number
    row: number
    level: CalendarLevel
    first: boolean
    busiest: boolean
}

export type CalendarMonth = { label: string; column: number }

export type OpeningMain = {
    year: number
    unit: 'hours' | 'caps'
    firstCap: { map: string; time: string; more: string | null }
    calendar: {
        days: CalendarDay[]
        columns: number
        months: CalendarMonth[]
        daysPlayed: number
    }
}

export type OpeningJokeData = {
    unit: 'hours' | 'caps'
    months: number[]
    daysPlayed: number
    daysInWindow: number
    busiest: { date: string; value: number } | null
}

const DAY_MS = 86_400_000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const HOUR_LEVELS = [0.75, 2, 4]
const CAP_LEVELS = [2, 4, 7]

function isoDay(ms: number): string {
    return new Date(ms).toISOString().slice(0, 10)
}

function dayMs(date: string): number {
    return Date.parse(`${date}T00:00:00Z`)
}

function formatInZone(instant: string | number, zone: string, locale: string, options: Intl.DateTimeFormatOptions): string {
    try {
        return new Intl.DateTimeFormat(locale, { ...options, timeZone: zone }).format(new Date(instant))
    } catch {
        return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(instant))
    }
}

function zonedDate(instant: string | number, zone: string): string {
    return formatInZone(instant, zone, 'en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

function zonedLongDate(instant: string, zone: string): string {
    return formatInZone(instant, zone, 'en-US', { weekday: 'long', month: 'long', day: 'numeric' })
}

export function calendarRange(recap: Pick<PlayerRecap, 'year' | 'window' | 'time_zone'>): { first: string; last: string } {
    const zone = recap.time_zone.name
    const yearStart = `${recap.year}-01-01`
    const yearEnd = `${recap.year}-12-31`
    const start = zonedDate(Date.parse(recap.window.start), zone)
    const end = zonedDate(Date.parse(recap.window.end) - 1, zone)
    return { first: start > yearStart ? start : yearStart, last: end < yearEnd ? end : yearEnd }
}

export function calendarLevel(value: number, unit: 'hours' | 'caps'): CalendarLevel {
    if (value <= 0) return 0
    const steps = unit === 'caps' ? CAP_LEVELS : HOUR_LEVELS
    const above = steps.filter(step => value >= step).length
    return (above + 1) as CalendarLevel
}

function busiestDay(opening: Chapter<'opening'>): { date: string; value: number } | null {
    if (opening.busiest_day) return { date: opening.busiest_day.date, value: opening.busiest_day.hours }
    let best: { date: string; value: number } | null = null
    for (const date of Object.keys(opening.calendar).sort()) {
        const value = opening.calendar[date]
        if (value > 0 && (!best || value > best.value)) best = { date, value }
    }
    return best
}

function monthTotals(opening: Chapter<'opening'>, year: number): number[] {
    const totals = Array.from({ length: 12 }, () => 0)
    for (const [date, value] of Object.entries(opening.calendar)) {
        if (Number(date.slice(0, 4)) !== year) continue
        totals[Number(date.slice(5, 7)) - 1] += value
    }
    return totals.map(total => Math.round(total * 10) / 10)
}

function buildCalendar(recap: PlayerRecap, opening: Chapter<'opening'>, busiest: string | null): OpeningMain['calendar'] {
    const { first, last } = calendarRange(recap)
    const firstCap = zonedDate(opening.first_cap.at, recap.time_zone.name)
    const start = dayMs(first)
    const count = Math.round((dayMs(last) - start) / DAY_MS) + 1
    const offset = (new Date(start).getUTCDay() + 6) % 7
    const days: CalendarDay[] = []
    const months: CalendarMonth[] = []
    for (let index = 0; index < count; index++) {
        const date = isoDay(start + index * DAY_MS)
        const slot = index + offset
        const column = Math.floor(slot / 7)
        days.push({
            date,
            column,
            row: slot % 7,
            level: calendarLevel(opening.calendar[date] ?? 0, opening.unit),
            first: date === firstCap,
            busiest: date === busiest,
        })
        if (date.endsWith('-01')) months.push({ label: MONTHS[Number(date.slice(5, 7)) - 1], column })
    }
    return { days, columns: Math.ceil((count + offset) / 7), months, daysPlayed: opening.days_played }
}

function tiles(recap: PlayerRecap, opening: Chapter<'opening'>, daysInWindow: number, busiest: OpeningJokeData['busiest']): FactTile[] {
    const streak = recap.chapters.runs?.streak
    const candidates: (FactTile | null)[] = [
        { label: 'Days Played', value: `${formatCount(opening.days_played)} of ${formatCount(daysInWindow)}` },
        busiest && {
            label: 'Busiest Day',
            value: `${opening.unit === 'caps' ? `${formatCount(busiest.value)} caps` : formatHours(busiest.value)} · ${formatRecapDate(busiest.date)}`,
            tone: opening.unit === 'caps' ? 'caps' : 'playtime',
        },
        streak && streak.days > 1 ? { label: 'Cap Streak', value: `${formatCount(streak.days)} days`, tone: 'caps' } : null,
        opening.unit === 'hours' && opening.typical_day_hours !== undefined
            ? { label: 'An Average Day', value: formatHours(opening.typical_day_hours), tone: 'playtime' }
            : null,
    ]
    return candidates.filter((tile): tile is FactTile => tile !== null)
}

export function openingSlide(recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    const opening = recap.chapters.opening
    if (!opening) return null
    const zone = recap.time_zone.name
    const busiest = busiestDay(opening)
    const calendar = buildCalendar(recap, opening, busiest?.date ?? null)
    const daysInWindow = calendar.days.length
    const caps = recap.chapters.runs?.caps
    const main: OpeningMain = {
        year: recap.year,
        unit: opening.unit,
        firstCap: {
            map: opening.first_cap.map,
            time: formatCapTime(opening.first_cap.time),
            more: caps !== undefined && caps > 1 ? formatCount(caps - 1) : null,
        },
        calendar,
    }
    const jokeData: OpeningJokeData = {
        unit: opening.unit,
        months: monthTotals(opening, recap.year),
        daysPlayed: opening.days_played,
        daysInWindow,
        busiest,
    }
    return {
        key: 'opening',
        palette: SLIDE_PALETTES.opening,
        durationMs: DEFAULT_DURATION_MS,
        label: 'Where It Started',
        lede: [
            { text: 'Your year began on ' },
            { text: zonedLongDate(opening.first_cap.at, zone), mark: 'accent' },
            { text: `, at ${formatRecapClock(opening.first_cap.at, zone)}.` },
        ],
        main,
        tiles: tiles(recap, opening, daysInWindow, busiest),
        joke: pickJoke(OPENING_JOKES, jokeData),
    }
}
