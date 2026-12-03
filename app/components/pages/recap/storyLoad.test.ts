import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { communityRecapFixture, recapFixture, recapStatusFixture } from '@/app/utils/fixtures/recapFixtures'
import { NO_RECAP_LINE } from './storyTypes'

const api = vi.hoisted(() => ({
    fetchPlayerRecap: vi.fn(),
    fetchCommunityRecap: vi.fn(),
}))
const zone = vi.hoisted(() => ({
    saveTimeZone: vi.fn(),
}))

vi.mock('@/app/utils/api', () => api)
vi.mock('@/app/components/recap/tracker/trackerApi', () => zone)

const { loadStory, zoneToSave, ZONE_SAVE_WAIT_MS } = await import('./storyLoad')

const signal = new AbortController().signal

afterEach(() => {
    vi.useRealTimers()
})

beforeEach(() => {
    api.fetchPlayerRecap.mockReset()
    api.fetchCommunityRecap.mockReset()
    zone.saveTimeZone.mockReset()
    zone.saveTimeZone.mockResolvedValue(undefined)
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

describe('zoneToSave', () => {
    const OWN_ID = '900000000010000001'
    const stored = recapStatusFixture('status-live')
    const unsaved = { ...stored, me: stored.me && { ...stored.me, time_zone: null } }
    const own = { kind: 'player', year: 2026, playerId: OWN_ID } as const

    it.each([
        { name: 'the own recap with no stored zone', target: own, status: unsaved, userId: OWN_ID, expected: 'America/Denver' },
        { name: 'a stored zone', target: own, status: stored, userId: OWN_ID, expected: null },
        { name: "another player's recap", target: { ...own, playerId: '900000000010000002' }, status: unsaved, userId: OWN_ID, expected: null },
        { name: 'an anonymous viewer', target: own, status: { ...unsaved, me: null }, userId: null, expected: null },
        { name: 'no status for the viewer', target: own, status: { ...unsaved, me: null }, userId: OWN_ID, expected: null },
        { name: 'the community story', target: { kind: 'community', year: 2026 } as const, status: unsaved, userId: OWN_ID, expected: null },
    ])('$name', ({ target, status, userId, expected }) => {
        expect(zoneToSave(target, status, userId, 'America/Denver')).toBe(expected)
    })

    it('sends nothing when the browser has no zone', () => {
        expect(zoneToSave(own, unsaved, OWN_ID, null)).toBeNull()
    })
})

describe('loadStory with a zone to save', () => {
    it('saves the zone before reading the recap', async () => {
        const order: string[] = []
        zone.saveTimeZone.mockImplementation(async () => {
            order.push('save')
        })
        api.fetchPlayerRecap.mockImplementation(async () => {
            order.push('read')
            return recapFixture('full')
        })
        await loadStory({ kind: 'player', year: 2026, playerId: '900000000010000011' }, 'token', signal, 'America/Denver')
        expect(zone.saveTimeZone).toHaveBeenCalledWith('token', 'America/Denver')
        expect(order).toEqual(['save', 'read'])
    })

    it('saves once per player while the save holds, and again after a failure', async () => {
        api.fetchPlayerRecap.mockResolvedValue(recapFixture('full'))
        zone.saveTimeZone.mockRejectedValueOnce(new Error('offline'))
        const target = { kind: 'player', year: 2026, playerId: '900000000010000012' } as const
        await expect(loadStory(target, 'token', signal, 'America/Denver')).resolves.toEqual({ kind: 'player', recap: recapFixture('full') })
        await loadStory(target, 'token', signal, 'America/Denver')
        await loadStory(target, 'token', signal, 'America/Denver')
        expect(zone.saveTimeZone).toHaveBeenCalledTimes(2)
    })

    it('shares one save between overlapping loads', async () => {
        api.fetchPlayerRecap.mockResolvedValue(recapFixture('full'))
        const target = { kind: 'player', year: 2026, playerId: '900000000010000013' } as const
        await Promise.all([loadStory(target, 'token', signal, 'America/Denver'), loadStory(target, 'token', signal, 'America/Denver')])
        expect(zone.saveTimeZone).toHaveBeenCalledTimes(1)
    })

    it('stops waiting for a slow save', async () => {
        vi.useFakeTimers()
        zone.saveTimeZone.mockReturnValue(new Promise(() => undefined))
        api.fetchPlayerRecap.mockResolvedValue(recapFixture('full'))
        const loading = loadStory({ kind: 'player', year: 2026, playerId: '900000000010000014' }, 'token', signal, 'America/Denver')
        await vi.advanceTimersByTimeAsync(ZONE_SAVE_WAIT_MS)
        await expect(loading).resolves.toEqual({ kind: 'player', recap: recapFixture('full') })
    })

    it('saves nothing without a zone', async () => {
        api.fetchPlayerRecap.mockResolvedValue(recapFixture('full'))
        await loadStory({ kind: 'player', year: 2026, playerId: '900000000010000015' }, 'token', signal)
        expect(zone.saveTimeZone).not.toHaveBeenCalled()
    })
})
