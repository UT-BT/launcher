import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/app/utils/api'
import { SyncMeError } from '@/app/utils/syncMe'
import { HOLD_MESSAGES, createHold, readHold } from './syncHolds'

function stubFetch(status: number, body: unknown) {
    const fetchMock = vi.fn().mockResolvedValue(new Response(
        body === undefined ? 'not json' : JSON.stringify(body),
        { status, headers: { 'Content-Type': 'application/json' } },
    ))
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

const HOLD = '0123456789abcdef'

describe('asking for a hold', () => {
    it('posts the server and their map, and reads the hold id and state', async () => {
        const fetchMock = stubFetch(202, { hold: HOLD, state: 'switching' })
        await expect(createHold('tok', { serverId: 'srv-4', mapName: 'CTF-BT-Their' })).resolves.toEqual({ hold: HOLD, state: 'switching' })
        const [url, init] = fetchMock.mock.calls[0]
        expect(url).toBe(`${API_BASE_URL}/sync/me/holds`)
        expect(init.method).toBe('POST')
        expect(JSON.parse(init.body)).toEqual({ server_id: 'srv-4', map_name: 'CTF-BT-Their' })
        expect(init.headers.Authorization).toBe('Bearer tok')
    })

    it.each([
        [{ hold: 'ABCDEF0123456789', state: 'ready' }],
        [{ hold: `${HOLD}?x`, state: 'ready' }],
        [{ hold: HOLD, state: 'failed' }],
        [{ hold: HOLD }],
        [undefined],
    ])('refuses an answer that is not a hold: %j', async body => {
        stubFetch(202, body)
        await expect(createHold('tok', { serverId: 'srv-4', mapName: 'CTF-BT-Their' })).rejects.toThrow(HOLD_MESSAGES.unreadable)
    })

    it.each([
        [409, { message: 'anything' }, HOLD_MESSAGES.taken],
        [409, undefined, HOLD_MESSAGES.taken],
        [404, undefined, HOLD_MESSAGES.offline],
        [503, { message: 'Play together is paused for a minute.' }, 'Play together is paused for a minute.'],
        [429, undefined, 'Too many changes at once. Try again in a minute.'],
        [401, { message: 'x' }, 'Sign in again to manage your friends.'],
    ])('answers %i with a plain message', async (status, body, message) => {
        stubFetch(status, body)
        const error = await createHold('tok', { serverId: 'srv-4', mapName: 'CTF-BT-Their' }).catch(e => e)
        expect(error).toBeInstanceOf(SyncMeError)
        expect(error.status).toBe(status)
        expect(error.message).toBe(message)
    })
})

describe('reading a hold', () => {
    it('reads its state and reason', async () => {
        const fetchMock = stubFetch(200, { state: 'failed', reason: 'unknown_map' })
        await expect(readHold('tok', HOLD)).resolves.toEqual({ state: 'failed', reason: 'unknown_map' })
        expect(fetchMock.mock.calls[0][0]).toBe(`${API_BASE_URL}/sync/me/holds/${HOLD}`)
    })

    it('reads an unknown or missing reason as none', async () => {
        stubFetch(200, { state: 'switching', reason: 'something new' })
        await expect(readHold('tok', HOLD)).resolves.toEqual({ state: 'switching', reason: null })
    })

    it('refuses an unknown state', async () => {
        stubFetch(200, { state: 'parked', reason: null })
        await expect(readHold('tok', HOLD)).rejects.toThrow(HOLD_MESSAGES.unreadable)
    })

    it('never sends a hold id that could change the path', async () => {
        const fetchMock = stubFetch(200, { state: 'ready', reason: null })
        await expect(readHold('tok', '../me/friends/1')).rejects.toBeInstanceOf(SyncMeError)
        expect(fetchMock).not.toHaveBeenCalled()
    })
})
