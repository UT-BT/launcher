import type { RushKind } from '@/app/utils/api'

export const RUSH_KIND_LABELS: Record<RushKind, string> = {
    month: 'Rusher of the Month',
    rising: 'Rising Rusher of the Month',
    year: 'Rusher of the Year',
}

export function formatRush(value: number | null | undefined): string {
    if (value == null || Number.isNaN(value)) return '—'
    return (Math.round(value) + 0).toLocaleString('en-US')
}
