import type { PlayerRecap } from '@/app/utils/api'
import { pickJoke } from '../jokes'
import { formatCount, formatHours, formatRecapDate, formatStanding } from '../storyFormat'
import { DEFAULT_DURATION_MS, SLIDE_PALETTES, type FactTile, type LedePart, type StoryContext, type StorySlide } from '../storyTypes'
import { TIME_JOKES } from './timeJokes'

export type TimeMain = {
    hours: string
    standing: string | null
    previous: { year: number; hours: string } | null
    months: number[]
    monthLabels: string[]
    peak: { month: number; label: string; hours: string }
}

export type TimeJokeData = {
    hours: number
    months: number[]
    peakMonth: number
    spectatingHours: number
    grindMinutesPerCap: number | null
    growth: number | null
    previousYear: number
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DECIMAL = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const HOURS_PER_DAY = 24
const NEARLY = 0.8
const ROUND_HERO_FROM = 100

export function formatGrind(minutesPerCap: number): string {
    if (minutesPerCap >= 60) return `${DECIMAL.format(minutesPerCap / 60)}h per cap`
    return `${formatCount(minutesPerCap)} min per cap`
}

export function heroHours(hours: number): string {
    return hours >= ROUND_HERO_FROM ? formatCount(Math.round(hours)) : DECIMAL.format(hours)
}

export function roughDuration(hours: number): string {
    if (hours < 1) {
        const minutes = Math.max(1, Math.round(hours * 60))
        return minutes === 1 ? 'a minute' : `${formatCount(minutes)} minutes`
    }
    if (hours < HOURS_PER_DAY) return `${DECIMAL.format(hours)} hours`
    const days = hours / HOURS_PER_DAY
    const whole = Math.floor(days)
    if (days - whole >= NEARLY) return `nearly ${formatCount(whole + 1)} days`
    return `${whole === 1 ? 'over a day' : `over ${formatCount(whole)} days`}`
}

export function peakMonth(months: number[]): number {
    return months.reduce((best, value, month) => (value > months[best] ? month : best), 0)
}

function tiles(time: NonNullable<PlayerRecap['chapters']['time']>): FactTile[] {
    const [home, second] = time.servers
    const candidates: (FactTile | null)[] = [
        { label: 'Longest Session', value: `${formatHours(time.longest.hours)} · ${formatRecapDate(time.longest.at.slice(0, 10))}`, tone: 'playtime' },
        home ? { label: 'Home Server', value: `${formatHours(home.hours)} · on ${home.name}`, tone: 'playtime' } : null,
        time.spectating_hours > 0 ? { label: 'Spectating', value: formatHours(time.spectating_hours) } : null,
        time.grind_minutes_per_cap !== undefined ? { label: 'Time per Cap', value: formatGrind(time.grind_minutes_per_cap), tone: 'playtime' } : null,
        second ? { label: 'Second Home', value: `${formatHours(second.hours)} · on ${second.name}`, tone: 'playtime' } : null,
    ]
    return candidates.filter((tile): tile is FactTile => tile !== null)
}

export function timeSlide(recap: PlayerRecap, _ctx: StoryContext): StorySlide | null {
    const time = recap.chapters.time
    if (!time) return null
    const peak = peakMonth(time.months)
    const previousYear = recap.year - 1
    const growth = time.previous_year_hours ? time.hours / time.previous_year_hours : null
    const lede: LedePart[] = [
        { text: "That's " },
        { text: roughDuration(time.hours), mark: 'accent' },
        { text: growth ? ` of BunnyTrack, ${DECIMAL.format(growth)}× compared to ${previousYear}.` : ' of BunnyTrack.' },
    ]
    const main: TimeMain = {
        hours: heroHours(time.hours),
        standing: formatStanding(time.standing),
        previous: time.previous_year_hours ? { year: previousYear, hours: formatHours(time.previous_year_hours) } : null,
        months: time.months,
        monthLabels: MONTHS,
        peak: { month: peak, label: MONTHS[peak], hours: formatHours(time.months[peak]) },
    }
    const jokeData: TimeJokeData = {
        hours: time.hours,
        months: time.months,
        peakMonth: peak,
        spectatingHours: time.spectating_hours,
        grindMinutesPerCap: time.grind_minutes_per_cap ?? null,
        growth,
        previousYear,
    }
    return {
        key: 'time',
        palette: SLIDE_PALETTES.time,
        durationMs: DEFAULT_DURATION_MS,
        label: 'Time Playing',
        lede,
        main,
        tiles: tiles(time),
        joke: pickJoke(TIME_JOKES, jokeData),
    }
}
