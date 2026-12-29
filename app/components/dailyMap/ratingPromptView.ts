import { useSyncExternalStore } from 'react'
import { toActiveTitle, type AchievementDefinition, type AchievementProgress, type ActiveTitle } from '@/app/utils/api'
import type { DailyMapViewer } from '@/app/utils/dailyMapApi'
import { counted } from './dailyMapStatus'

const MAP_CRITIC = 'map_critic'

export interface NextCriticTitle {
    text: string
    title: ActiveTitle
}

export function nextCriticTitle(definitions: AchievementDefinition[], items: AchievementProgress[]): NextCriticTitle | null {
    const progress = items.find(({ code }) => code === MAP_CRITIC)
    if (!progress || progress.maxed || progress.next_threshold === null) return null
    const missing = progress.next_threshold - progress.current_value
    const nextTier = definitions
        .find(({ code }) => code === MAP_CRITIC)
        ?.tiers.find(({ threshold }) => threshold === progress.next_threshold)
    const title = toActiveTitle(nextTier?.title)
    return title && missing > 0 ? { text: `${counted(missing, 'more review')} to the next title`, title } : null
}

function ratingKey(me: DailyMapViewer, mapName: string): string {
    return JSON.stringify([me.row?.user_id ?? null, mapName])
}

export function createRatedMaps() {
    let rated: ReadonlySet<string> = new Set()
    const listeners = new Set<() => void>()
    return {
        subscribe(listener: () => void) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
        getSnapshot: () => rated,
        add(me: DailyMapViewer, mapName: string) {
            rated = new Set(rated).add(ratingKey(me, mapName))
            for (const listener of listeners) listener()
        },
    }
}

export const ratedMaps = createRatedMaps()

export function useRatedMaps(): ReadonlySet<string> {
    return useSyncExternalStore(ratedMaps.subscribe, ratedMaps.getSnapshot, ratedMaps.getSnapshot)
}

export function asksForRating(me: DailyMapViewer, mapName: string, rated: ReadonlySet<string>): boolean {
    return me.done && !me.reviewed && !rated.has(ratingKey(me, mapName))
}
