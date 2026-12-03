import { saveTimeZone } from '@/app/components/recap/tracker/trackerApi'
import { fetchCommunityRecap, fetchPlayerRecap, type CommunityRecap, type PlayerRecap, type RecapStatus } from '@/app/utils/api'
import type { StoryTarget } from './storyRoute'
import { NO_RECAP_LINE } from './storyTypes'

export type StoryToLoad = Extract<StoryTarget, { kind: 'player' | 'community' }>

export type LoadedStory =
    | { kind: 'player'; recap: PlayerRecap }
    | { kind: 'community'; recap: CommunityRecap; notice: string | null }

export const ZONE_SAVE_WAIT_MS = 3000

const zoneSaves = new Map<string, Promise<void>>()

export function browserTimeZone(): string | null {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || null
    } catch {
        return null
    }
}

export function zoneToSave(target: StoryTarget, status: RecapStatus | null, userId: string | null, browserZone: string | null): string | null {
    if (target.kind !== 'player' || !userId || target.playerId !== userId) return null
    if (!status?.me || status.me.time_zone !== null) return null
    return browserZone
}

function saveZoneOnce(accessToken: string, userId: string, timeZone: string): Promise<void> {
    const pending = zoneSaves.get(userId)
    if (pending) return pending
    const save = saveTimeZone(accessToken, timeZone).then(
        () => undefined,
        () => {
            zoneSaves.delete(userId)
        },
    )
    zoneSaves.set(userId, save)
    return save
}

function settleWithin(work: Promise<void>, ms: number): Promise<void> {
    return new Promise(resolve => {
        const timer = setTimeout(resolve, ms)
        void work.then(() => {
            clearTimeout(timer)
            resolve()
        })
    })
}

export async function loadStory(target: StoryToLoad, accessToken: string, signal: AbortSignal, saveZone: string | null = null): Promise<LoadedStory> {
    if (target.kind === 'player') {
        if (saveZone) await settleWithin(saveZoneOnce(accessToken, target.playerId, saveZone), ZONE_SAVE_WAIT_MS)
        const recap = await fetchPlayerRecap(accessToken, target.year, target.playerId, signal)
        if (recap) return { kind: 'player', recap }
        return { kind: 'community', recap: await fetchCommunityRecap(accessToken, target.year, signal), notice: NO_RECAP_LINE }
    }
    return { kind: 'community', recap: await fetchCommunityRecap(accessToken, target.year, signal), notice: null }
}
