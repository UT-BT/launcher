import type { RushKind } from '@/app/utils/api'

export const RUSH_KIND_LABELS: Record<RushKind, string> = {
    month: 'Rusher of the Month',
    rising: 'Rising Rusher of the Month',
    year: 'Rusher of the Year',
}

export const RUSH_COUNTED_MAPS = { overall: 250, month: 15, year: 250 } as const

export const RANK_CHANGE_DAYS = 30

export function firstPlaces(count: number | null): string {
    return `${formatRush(count)} 1st ${count === 1 ? 'place' : 'places'}`
}

export function formatRush(value: number | null | undefined): string {
    if (value == null || Number.isNaN(value)) return '—'
    return (Math.round(value) + 0).toLocaleString('en-US')
}
