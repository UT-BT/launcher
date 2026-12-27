import type { RushHistoryDay } from '@/app/utils/api'
import { DAY_MS } from '@/app/utils/chartBuckets'

export type RushHistoryRange = '3m' | '1y' | 'all'

export interface RushHistoryPoint {
    time: number
    rating: number | null
    marked: boolean
}

export const RUSH_HISTORY_RANGES: { value: RushHistoryRange; label: string }[] = [
    { value: '3m', label: '3 months' },
    { value: '1y', label: '1 year' },
    { value: 'all', label: 'All' },
]

const RANGE_MONTHS: Record<RushHistoryRange, number> = { '3m': 3, '1y': 12, all: Infinity }
const MAX_BUCKETS = 150
const MAX_TICKS = 5
const DAY_TICKS_UP_TO_DAYS = 120
const MONTH_STEPS = [1, 3, 6, 12, 24, 60]

interface RatedDay {
    time: number
    rating: number
}

function rangeStart(newest: number, range: RushHistoryRange): number {
    const months = RANGE_MONTHS[range]
    if (!Number.isFinite(months)) return -Infinity
    const date = new Date(newest)
    const year = date.getUTCFullYear()
    const month = date.getUTCMonth() - months
    const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
    return Date.UTC(year, month, Math.min(date.getUTCDate(), lastDayOfMonth))
}

function unbrokenRuns(days: RatedDay[]): RatedDay[][] {
    const runs: RatedDay[][] = []
    for (const day of days) {
        const run = runs.at(-1)
        if (run && day.time - run[run.length - 1].time <= DAY_MS) run.push(day)
        else runs.push([day])
    }
    return runs
}

function thinned(run: RatedDay[], start: number, bucketMs: number): RatedDay[] {
    if (bucketMs <= DAY_MS) return run
    const ends = new Map<number, { low: RatedDay; high: RatedDay }>()
    for (const day of run) {
        const bucket = Math.floor((day.time - start) / bucketMs)
        const { low, high } = ends.get(bucket) ?? { low: day, high: day }
        ends.set(bucket, { low: day.rating < low.rating ? day : low, high: day.rating > high.rating ? day : high })
    }
    const kept = new Set([run[0], run[run.length - 1], ...[...ends.values()].flatMap(({ low, high }) => [low, high])])
    return run.filter(day => kept.has(day))
}

export function rushHistoryPoints(days: RushHistoryDay[], range: RushHistoryRange): RushHistoryPoint[] {
    if (days.length === 0) return []
    const all = days.map(day => ({ time: Date.parse(day.day), rating: day.rating }))
    const newest = all[all.length - 1].time
    const from = rangeStart(newest, range)
    const inRange = all.filter(day => day.time >= from)
    const start = inRange[0].time
    const bucketMs = Math.ceil((newest - start) / DAY_MS / MAX_BUCKETS) * DAY_MS

    return unbrokenRuns(inRange).flatMap((run, index, runs) => {
        const last = run[run.length - 1]
        const points: RushHistoryPoint[] = thinned(run, start, bucketMs)
            .map(day => ({ ...day, marked: run.length === 1 || day.time === newest }))
        if (index < runs.length - 1) points.push({ time: last.time + DAY_MS, rating: null, marked: false })
        return points
    })
}

function daySpan(points: RushHistoryPoint[]): number {
    return points.length ? (points[points.length - 1].time - points[0].time) / DAY_MS : 0
}

function monthStarts(from: number, to: number): { time: number; month: number }[] {
    const first = new Date(from)
    const starts: { time: number; month: number }[] = []
    for (let month = first.getUTCFullYear() * 12 + first.getUTCMonth(); ; month += 1) {
        const time = Date.UTC(Math.floor(month / 12), month % 12)
        if (time > to) return starts
        if (time >= from) starts.push({ time, month })
    }
}

export function rushHistoryTicks(points: RushHistoryPoint[]): number[] {
    if (points.length === 0) return []
    const from = points[0].time
    const to = points[points.length - 1].time
    const span = daySpan(points)
    if (span <= DAY_TICKS_UP_TO_DAYS) {
        const step = Math.max(1, Math.ceil(span / MAX_TICKS)) * DAY_MS
        return Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, index) => from + index * step)
    }
    const starts = monthStarts(from, to)
    const spaced = MONTH_STEPS.map(step => starts.filter(({ month }) => month % step === 0))
    return (spaced.find(ticks => ticks.length <= MAX_TICKS) ?? spaced[spaced.length - 1]).map(({ time }) => time)
}

export function formatRushTick(time: number, points: RushHistoryPoint[]): string {
    const options: Intl.DateTimeFormatOptions = daySpan(points) <= DAY_TICKS_UP_TO_DAYS
        ? { month: 'short', day: 'numeric' }
        : { month: 'short', year: 'numeric' }
    return new Date(time).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
}

export function formatRushDay(time: number): string {
    return new Date(time).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
}
