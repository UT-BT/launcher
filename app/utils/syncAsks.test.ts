import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/app/utils/api'
import { SYNC_ME_MESSAGES, SyncMeError } from '@/app/utils/syncMe'
import { ASK_MESSAGES, cancelAsk, createAsk, readAsk } from './syncAsks'

function stubFetch(status: number, body: unknown) {
    const fetchMock = vi.fn().mockResolvedValue(new Response(
        status === 204 ? null : body === undefined ? 'not json' : JSON.stringify(body),
        { status, headers: { 'Content-Type': 'application/json' } },
    ))
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

const ASK = '0123456789abcdef'

describe('asking to play', () => {
    it('posts the target and reads the ask id and state', async () => {
        const fetchMock = stubFetch(202, { ask: ASK, state: 'waiting' })
        await expect(createAsk('tok', '42')).resolves.toEqual({ ask: ASK, state: 'waiting' })
        const [url, init] = fetchMock.mock.calls[0]
        expect(url).toBe(`${API_BASE_URL}/sync/me/asks`)
        expect(init.method).toBe('POST')
        expect(JSON.parse(init.body)).toEqual({ target: '42' })
        expect(init.headers.Authorization).toBe('Bearer tok')
    })

    it.each(['accepted', 'declined'] as const)('reads an immediate %s', async state => {
        stubFetch(202, { ask: ASK, state })
        await expect(createAsk('tok', '42')).resolves.toEqual({ ask: ASK, state })
    })

    it.each([
        [{ ask: 'ABCDEF0123456789', state: 'waiting' }],
        [{ ask: `${ASK}?x`, state: 'waiting' }],
        [{ ask: ASK, state: 'expired' }],
        [{ ask: ASK, state: 'maybe' }],
        [{ ask: ASK }],
        [{ state: 'waiting' }],
        [[]],
        [undefined],
    ])('refuses an answer that is not an ask: %j', async body => {
        stubFetch(202, body)
        await expect(createAsk('tok', '42')).rejects.toThrow(ASK_MESSAGES.unreadable)
    })

    it('refuses a target that is not a player id before any request', async () => {
        const fetchMock = stubFetch(202, { ask: ASK, state: 'waiting' })
        await expect(createAsk('tok', '../42')).rejects.toThrow(SYNC_ME_MESSAGES.invalid)
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it.each([
        [404, { message: 'anything' }, ASK_MESSAGES.offline],
        [404, undefined, ASK_MESSAGES.offline],
        [400, undefined, SYNC_ME_MESSAGES.invalid],
        [400, { message: "That change isn't valid." }, "That change isn't valid."],
        [429, undefined, SYNC_ME_MESSAGES.busy],
        [503, undefined, SYNC_ME_MESSAGES.unavailable],
        [401, { message: 'whatever' }, SYNC_ME_MESSAGES.signedOut],
    ])('a %i says what went wrong', async (status, body, message) => {
        stubFetch(status, body)
        const error = await createAsk('tok', '42').catch((e: unknown) => e)
        expect(error).toBeInstanceOf(SyncMeError)
        expect((error as SyncMeError).status).toBe(status)
        expect((error as SyncMeError).message).toBe(message)
    })
})

describe('reading an ask', () => {
    it.each(['waiting', 'accepted', 'declined', 'expired'] as const)('reads %s', async state => {
        const fetchMock = stubFetch(200, { state })
        await expect(readAsk('tok', ASK)).resolves.toBe(state)
        const [url, init] = fetchMock.mock.calls[0]
        expect(url).toBe(`${API_BASE_URL}/sync/me/asks/${ASK}`)
        expect(init.method).toBe('GET')
    })

    it('refuses an ask id that is not 16 lowercase hex characters before any request', async () => {
        const fetchMock = stubFetch(200, { state: 'waiting' })
        await expect(readAsk('tok', '../me')).rejects.toThrow(ASK_MESSAGES.unreadable)
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it.each([[{ state: 'maybe' }], [{}], [undefined]])('refuses an unknown answer: %j', async body => {
        stubFetch(200, body)
        await expect(readAsk('tok', ASK)).rejects.toThrow(ASK_MESSAGES.unreadable)
    })

    it('a 404 means the ask is gone', async () => {
        stubFetch(404, undefined)
        const error = await readAsk('tok', ASK).catch((e: unknown) => e)
        expect((error as SyncMeError).status).toBe(404)
        expect((error as SyncMeError).message).toBe(ASK_MESSAGES.offline)
    })
})

describe('cancelling an ask', () => {
    it('deletes it and takes a 204', async () => {
        const fetchMock = stubFetch(204, undefined)
        await expect(cancelAsk('tok', ASK)).resolves.toBeUndefined()
        const [url, init] = fetchMock.mock.calls[0]
        expect(url).toBe(`${API_BASE_URL}/sync/me/asks/${ASK}`)
        expect(init.method).toBe('DELETE')
        expect(init.headers.Authorization).toBe('Bearer tok')
    })

    it('throws on a refusal', async () => {
        stubFetch(503, undefined)
        await expect(cancelAsk('tok', ASK)).rejects.toThrow(SYNC_ME_MESSAGES.unavailable)
    })

    it('refuses a bad ask id before any request', async () => {
        const fetchMock = stubFetch(204, undefined)
        await expect(cancelAsk('tok', 'x')).rejects.toThrow(ASK_MESSAGES.unreadable)
        expect(fetchMock).not.toHaveBeenCalled()
    })
})
