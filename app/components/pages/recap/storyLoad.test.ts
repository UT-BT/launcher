import { beforeEach, describe, expect, it, vi } from 'vitest'
import { communityRecapFixture, recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { NO_RECAP_LINE } from './storyTypes'

const api = vi.hoisted(() => ({
    fetchPlayerRecap: vi.fn(),
    fetchCommunityRecap: vi.fn(),
}))

vi.mock('@/app/utils/api', () => api)

const { loadStory } = await import('./storyLoad')

const signal = new AbortController().signal

beforeEach(() => {
    api.fetchPlayerRecap.mockReset()
    api.fetchCommunityRecap.mockReset()
    api.fetchCommunityRecap.mockResolvedValue(communityRecapFixture('community-2026'))
})

describe('loadStory', () => {
    it('loads the player recap', async () => {
        api.fetchPlayerRecap.mockResolvedValue(recapFixture('full'))
        await expect(loadStory({ kind: 'player', year: 2026, playerId: '900000000010000001' }, 'token', signal))
            .resolves.toEqual({ kind: 'player', recap: recapFixture('full') })
        expect(api.fetchPlayerRecap).toHaveBeenCalledWith('token', 2026, '900000000010000001', signal)
        expect(api.fetchCommunityRecap).not.toHaveBeenCalled()
    })

    it('falls back to the community story with the neutral line when the player has none to show', async () => {
        api.fetchPlayerRecap.mockResolvedValue(null)
        await expect(loadStory({ kind: 'player', year: 2026, playerId: '900000000010000099' }, '', signal))
            .resolves.toEqual({ kind: 'community', recap: communityRecapFixture('community-2026'), notice: NO_RECAP_LINE })
        expect(api.fetchCommunityRecap).toHaveBeenCalledWith('', 2026, signal)
    })

    it('loads the community story without a line', async () => {
        await expect(loadStory({ kind: 'community', year: 2026 }, '', signal))
            .resolves.toEqual({ kind: 'community', recap: communityRecapFixture('community-2026'), notice: null })
        expect(api.fetchPlayerRecap).not.toHaveBeenCalled()
    })
})
