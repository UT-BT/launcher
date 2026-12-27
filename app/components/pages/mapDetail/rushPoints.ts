import type { MapMetadata, RushMapPoints } from '@/app/utils/api'

export type RushPointsByPlayer = ReadonlyMap<string, number>

export function earnsRushPoints(map: Pick<MapMetadata, 'required_players' | 'active'>): boolean {
    return map.required_players <= 1 && map.active !== false
}

export function rushPointsByPlayer({ rows }: RushMapPoints): RushPointsByPlayer | null {
    return rows.length > 0 ? new Map(rows.map(row => [row.user_id, row.place_points])) : null
}

export function rushPointsOf(points: RushPointsByPlayer | null, userId: string | number): number | null {
    return points?.get(String(userId)) ?? null
}

export function compareRushPoints(a: number | null, b: number | null, direction: 'asc' | 'desc'): number {
    if (a === null || b === null) return Number(a === null) - Number(b === null)
    return direction === 'asc' ? a - b : b - a
}
