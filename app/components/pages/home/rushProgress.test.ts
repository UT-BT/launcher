import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchUserSummary } from '@/app/utils/api'
import { rushTiles } from './rushProgress'

function stubSummary(rush: Record<string, unknown>) {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response(JSON.stringify({
        success: true,
        data: { medals: { rank: 7, points: 2969 }, counts: {}, ...rush },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))
}

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('Rush standing from the user summary', () => {
    it.each([
        ['a ranked player', { rush: { rating: 19324.3, rank: 1204, maps_counted: 250 } }, { rank: '#1,204', rating: '19,324', unavailable: false }],
        ['a player without a rating', { rush: { rating: 0, rank: null, maps_counted: 0 } }, { rank: 'Unranked', rating: '—', unavailable: false }],
        ['a rated player who is not ranked', { rush: { rating: 812.4, rank: null, maps_counted: 9 } }, { rank: 'Unranked', rating: '812', unavailable: false }],
        ['a response without the field, never the old rank or points', {}, { rank: '—', rating: '—', unavailable: true }],
    ])('shows %s', async (_, body, tiles) => {
        stubSummary(body)

        expect(rushTiles(await fetchUserSummary('token', 42))).toEqual(tiles)
    })
})
