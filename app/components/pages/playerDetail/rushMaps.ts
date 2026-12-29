import type { RushUserMap } from '@/app/utils/api'
import { displayMapName } from '@/app/utils/format'
import { formatRush } from '@/app/utils/rush'

export type RushMapSort = 'map' | 'place' | 'time' | 'age' | 'points'

export interface RushMapView {
    query: string
    field: RushMapSort
    direction: 'asc' | 'desc'
}

const DAYS_PER_YEAR = 365
const DAYS_PER_MONTH = DAYS_PER_YEAR / 12
const MONTHS_FROM_DAYS = 60

const COMPARE: Record<RushMapSort, (a: RushUserMap, b: RushUserMap) => number> = {
    map: (a, b) => displayMapName(a.map).localeCompare(displayMapName(b.map)),
    place: (a, b) => a.place - b.place,
    time: (a, b) => a.cap_time_seconds - b.cap_time_seconds,
    age: (a, b) => a.age_days - b.age_days,
    points: (a, b) => a.current_points - b.current_points,
}

function counted(amount: number, unit: string): string {
    return `${amount} ${unit}${amount === 1 ? '' : 's'}`
}

export function decayedPoints(map: Pick<RushUserMap, 'place_points' | 'current_points'>): { placePoints: string | null; current: string } {
    const placePoints = formatRush(map.place_points)
    const current = formatRush(map.current_points)
    return { placePoints: placePoints === current ? null : placePoints, current }
}

export function formatAge(days: number): string {
    if (days < 1) return 'Today'
    if (days < MONTHS_FROM_DAYS) return counted(days, 'day')
    if (days < DAYS_PER_YEAR) return counted(Math.round(days / DAYS_PER_MONTH), 'month')
    return counted(Math.round((days / DAYS_PER_YEAR) * 10) / 10, 'year')
}

export function rushMapRows(rows: RushUserMap[], { query, field, direction }: RushMapView): RushUserMap[] {
    const term = query.trim().toLowerCase()
    const sign = direction === 'asc' ? 1 : -1
    return rows
        .filter(row => displayMapName(row.map).toLowerCase().includes(term))
        .sort((a, b) => COMPARE[field](a, b) * sign || b.current_points - a.current_points)
}
