import type { PlayerRecap, Standing } from '@/app/utils/api'

export { formatCapTime } from '@/app/utils/format'

const COUNT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const DECIMAL = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const PERCENT = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 0 })

export function formatCount(value: number): string {
    return COUNT.format(value)
}

export function formatHours(hours: number): string {
    return `${DECIMAL.format(hours)} h`
}

export function formatStanding(standing: Standing): string | null {
    if (!standing) return null
    if ('rank' in standing) return `#${formatCount(standing.rank)} of ${formatCount(standing.of)}`
    return `top ${standing.top_pct}%`
}

export function formatShare(share: number): string {
    return PERCENT.format(share)
}

export function formatHourOfDay(hour: number): string {
    return `${String(hour).padStart(2, '0')}:00`
}

export function formatRecapDate(date: string, options: { weekday?: boolean; year?: boolean } = {}): string {
    return new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        month: 'short',
        day: 'numeric',
        ...(options.weekday ? { weekday: 'short' } : {}),
        ...(options.year ? { year: 'numeric' } : {}),
    }).format(new Date(`${date}T00:00:00Z`))
}

function inZone(zone: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    try {
        return new Intl.DateTimeFormat('en-US', { ...options, timeZone: zone })
    } catch {
        return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' })
    }
}

export function formatRecapInstant(instant: string, zone: string): string {
    return inZone(zone, { month: 'short', day: 'numeric' }).format(new Date(instant))
}

export function formatRecapClock(instant: string, zone: string): string {
    return inZone(zone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(instant))
}

export function formatZoneLabel(timeZone: PlayerRecap['time_zone']): string {
    if (!timeZone.name.includes('/')) return timeZone.name
    const city = timeZone.name.split('/').pop() ?? timeZone.name
    return `${city.replace(/_/g, ' ')} time`
}
