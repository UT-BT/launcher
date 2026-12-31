import type { UserSummary } from '@/app/utils/api'
import { capItAllTiles } from './capItAllProgress'
import { rushTiles } from './rushProgress'

export type ProgressGroupId = 'rush' | 'cap-it-all' | 'activity'

export interface ProgressStat {
    label: string
    value: string
    unavailable?: boolean
}

export interface ProgressGroup {
    id: ProgressGroupId
    title: string
    view: string | null
    stats: ProgressStat[]
}

function count(value: number | null | undefined): string {
    return (value ?? 0).toLocaleString()
}

export function playtime(seconds: number | null | undefined): string {
    const safeSeconds = Math.max(0, Number(seconds) || 0)
    const hours = Math.floor(safeSeconds / 3600)
    const minutes = Math.floor((safeSeconds % 3600) / 60)
    return hours > 0 ? `${hours.toLocaleString()}h ${minutes}m` : `${minutes}m`
}

export function progressGroups(summary: UserSummary): ProgressGroup[] {
    const { counts, medals } = summary
    const rush = rushTiles(summary)
    const capItAll = capItAllTiles(summary)
    return [
        {
            id: 'rush', title: 'Rush', view: 'rush-rating',
            stats: [
                { label: 'Rank', value: rush.rank, unavailable: rush.unavailable },
                { label: 'Rating', value: rush.rating, unavailable: rush.unavailable },
                { label: 'World Records', value: count(medals?.world_records) },
            ],
        },
        {
            id: 'cap-it-all', title: 'Cap It All', view: 'cap-it-all',
            stats: [
                { label: 'Rank', value: capItAll.rank, unavailable: capItAll.unavailable },
                { label: 'Unique Maps', value: count(counts?.unique_maps) },
                { label: 'Uncapped Maps', value: count(counts?.uncapped_maps) },
            ],
        },
        {
            id: 'activity', title: 'Activity', view: null,
            stats: [
                { label: 'Certified Caps', value: count(counts?.certified_caps) },
                { label: 'Team Maps', value: capItAll.teamCaps, unavailable: capItAll.unavailable },
                { label: 'Playtime', value: playtime(counts?.total_playtime_seconds) },
            ],
        },
    ]
}
