import { fetchCommunityRecap, fetchPlayerRecap, type CommunityRecap, type PlayerRecap } from '@/app/utils/api'
import type { StoryTarget } from './storyRoute'
import { NO_RECAP_LINE } from './storyTypes'

export type StoryToLoad = Extract<StoryTarget, { kind: 'player' | 'community' }>

export type LoadedStory =
    | { kind: 'player'; recap: PlayerRecap }
    | { kind: 'community'; recap: CommunityRecap; notice: string | null }

export async function loadStory(target: StoryToLoad, accessToken: string, signal: AbortSignal): Promise<LoadedStory> {
    if (target.kind === 'player') {
        const recap = await fetchPlayerRecap(accessToken, target.year, target.playerId, signal)
        if (recap) return { kind: 'player', recap }
        return { kind: 'community', recap: await fetchCommunityRecap(accessToken, target.year, signal), notice: NO_RECAP_LINE }
    }
    return { kind: 'community', recap: await fetchCommunityRecap(accessToken, target.year, signal), notice: null }
}
