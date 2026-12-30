import type { DailyMapPoints } from './dailyMapApi'

const DAY = /^\d{4}-\d{2}-\d{2}$/

const DAY_LABEL = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

const twoDigits = (value: number) => String(value).padStart(2, '0')

export function dailyMapDayLabel(day: string | null | undefined): string {
    if (!day || !DAY.test(day)) return '—'
    const date = new Date(`${day}T00:00:00Z`)
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) return '—'
    return DAY_LABEL.format(date)
}

export function dailyMapCountdown(until: string | null | undefined, now: number): string | null {
    const left = Math.ceil((Date.parse(until ?? '') - now) / 1000)
    if (Number.isNaN(left) || left <= 0) return null
    const hours = Math.floor(left / 3600)
    const minutes = Math.floor((left % 3600) / 60)
    const seconds = left % 60
    if (hours > 0) return `${hours}h ${twoDigits(minutes)}m ${twoDigits(seconds)}s`
    if (minutes > 0) return `${minutes}m ${twoDigits(seconds)}s`
    return `${seconds}s`
}

export function dailyMapPointsText(points: DailyMapPoints | null | undefined): string | null {
    if (!points) return null
    if (points.now >= points.with_goal) return `${points.now} Rush points`
    return `${points.now} Rush points, ${points.with_goal} with the shared goal`
}
