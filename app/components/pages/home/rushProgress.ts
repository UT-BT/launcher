import type { UserSummary } from '@/app/utils/api'
import { formatRush } from '@/app/utils/rush'

export interface RushTiles {
    rank: string
    rating: string
    unavailable: boolean
}

export function rushTiles({ rush }: Pick<UserSummary, 'rush'>): RushTiles {
    if (!rush) return { rank: '—', rating: '—', unavailable: true }
    return {
        rank: rush.rank === null ? 'Unranked' : `#${formatRush(rush.rank)}`,
        rating: rush.rating > 0 ? formatRush(rush.rating) : '—',
        unavailable: false,
    }
}
