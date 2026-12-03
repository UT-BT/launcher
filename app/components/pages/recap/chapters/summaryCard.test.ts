import { beforeEach, describe, expect, it, vi } from 'vitest'

const getProfile = vi.fn()
const apiRequest = vi.fn()

vi.mock('@/app/platform', () => ({ platformAuth: { getProfile: () => getProfile() } }))
vi.mock('@/app/utils/api', () => ({
    ApiError: class extends Error {
        status: number
        constructor(status: number, _message: string | undefined, fallback: string) {
            super(fallback)
            this.status = status
        }
    },
    apiRequest: (url: string, opts: { token?: string }) => apiRequest(url, opts),
}))

const STORY = 'https://api.utbt.net/recap/2026/900000000000010001/card.png?format=story&v=a1b2c3d4'
const SQUARE = 'https://api.utbt.net/recap/2026/900000000000010001/card.png?format=square&v=a1b2c3d4'

function png(label: string): Response {
    return new Response(new Blob([label], { type: 'image/png' }), { status: 200 })
}

async function freshLoader() {
    vi.resetModules()
    return (await import('./summaryCard')).loadSummaryCard
}

beforeEach(() => {
    getProfile.mockReset()
    apiRequest.mockReset()
    getProfile.mockResolvedValue({ discordId: '900000000000010001', accessToken: 'token-a' })
    apiRequest.mockImplementation(async (url: string) => png(url))
})

describe('loadSummaryCard', () => {
    it('fetches a card once with the signed-in token and hands the same image back after', async () => {
        const load = await freshLoader()
        const first = await load(STORY)
        const again = await load(STORY)

        expect(again).toBe(first)
        expect(first.type).toBe('image/png')
        expect(apiRequest).toHaveBeenCalledTimes(1)
        expect(apiRequest).toHaveBeenCalledWith(STORY, { token: 'token-a' })
    })

    it('fetches each format on its own', async () => {
        const load = await freshLoader()
        await load(STORY)
        await load(SQUARE)

        expect(apiRequest.mock.calls.map(call => call[0])).toEqual([STORY, SQUARE])
    })

    it('fetches without a token for an anonymous visitor, and again once someone signs in', async () => {
        const load = await freshLoader()
        getProfile.mockResolvedValueOnce(undefined)
        await load(STORY)
        await load(STORY)

        expect(apiRequest.mock.calls.map(call => call[1])).toEqual([{ token: '' }, { token: 'token-a' }])
    })

    it('reports a failed card and tries again on the next load', async () => {
        const load = await freshLoader()
        apiRequest.mockResolvedValueOnce(new Response('', { status: 500 }))

        await expect(load(STORY)).rejects.toMatchObject({ status: 500 })
        await expect(load(STORY)).resolves.toBeInstanceOf(Blob)
        expect(apiRequest).toHaveBeenCalledTimes(2)
    })

    it('reads the profile defensively and keeps working when it throws', async () => {
        const load = await freshLoader()
        getProfile.mockRejectedValueOnce(new Error('ipc closed'))

        await expect(load(STORY)).resolves.toBeInstanceOf(Blob)
        expect(apiRequest).toHaveBeenCalledWith(STORY, { token: '' })
    })
})
