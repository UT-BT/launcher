import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL } from '@/app/utils/api'
import {
    SYNC_ME_MESSAGES, SyncMeError, addFriend, blockPlayer, fetchSyncMe, markOffline, markOnline, parseSyncMe, removeFriend,
    saveSyncMode, syncMeErrorMessage, unblockPlayer, type SyncMe,
} from './syncMe'

const BODY = {
    mode: 3,
    max_list: 100,
    friends: [
        { id: '900000000000000001', name: 'Ann', playing: { server_id: 'srv-1', map_name: 'CTF-BT-Test', spectator: false }, online: true },
        { id: '900000000000000002', name: 'Bob', playing: { server_id: 'srv-2', map_name: 'CTF-BT-Other', spectator: true }, online: false },
        { id: '900000000000000003', name: 'Cat', playing: null, online: true },
        { id: '900000000000000009', name: 'Gus', playing: null, online: false },
    ],
    requests: {
        received: [{ id: '900000000000000004', name: 'Dan' }],
        sent: [{ id: '900000000000000006', name: 'Fay' }],
    },
    blocked: [{ id: '900000000000000005', name: 'Eve' }],
    joinable: [{ id: '900000000000000007', answer: 'play' }, { id: '900000000000000008', answer: 'ask' }],
}

const PARSED: SyncMe = {
    mode: 3,
    max_list: 100,
    friends: [
        { id: '900000000000000001', name: 'Ann', playing: { server_id: 'srv-1', map_name: 'CTF-BT-Test', spectator: false }, online: true },
        { id: '900000000000000002', name: 'Bob', playing: { server_id: 'srv-2', map_name: 'CTF-BT-Other', spectator: true }, online: false },
        { id: '900000000000000003', name: 'Cat', playing: null, online: true },
        { id: '900000000000000009', name: 'Gus', playing: null, online: false },
    ],
    requests: {
        received: [{ id: '900000000000000004', name: 'Dan' }],
        sent: [{ id: '900000000000000006', name: 'Fay' }],
    },
    blocked: [{ id: '900000000000000005', name: 'Eve' }],
    joinable: [{ id: '900000000000000007', answer: 'play' }, { id: '900000000000000008', answer: 'ask' }],
}

function stubFetch(status: number, body: unknown) {
    const fetchMock = vi.fn().mockResolvedValue(new Response(
        body === undefined ? 'not json' : JSON.stringify(body),
        { status, headers: { 'Content-Type': 'application/json' } },
    ))
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
}

function sent(fetchMock: ReturnType<typeof vi.fn>) {
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    return { url, method: init.method, body: init.body, headers: init.headers as Record<string, string> }
}

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('parseSyncMe', () => {
    it('reads the full sync data body', () => {
        expect(parseSyncMe(BODY)).toEqual(PARSED)
    })

    it('reads an empty account as Ask with empty lists', () => {
        expect(parseSyncMe({ mode: 2, max_list: 100, friends: [], requests: { received: [], sent: [] }, blocked: [] })).toEqual({
            mode: 2, max_list: 100, friends: [], requests: { received: [], sent: [] }, blocked: [], joinable: [],
        })
    })

    it('drops the fields of the first version', () => {
        const parsed = parseSyncMe({
            mode: 2,
            friends: [{ id: '42', name: 'Ann', trusts_you: true, join: 'join', playing: null }],
            added_you: [{ id: '43', name: 'Bob' }],
        })
        expect(parsed).toEqual({
            mode: 2, max_list: null, friends: [{ id: '42', name: 'Ann', playing: null, online: false }], requests: { received: [], sent: [] }, blocked: [], joinable: [],
        })
    })

    it('bounds what it reads', () => {
        const parsed = parseSyncMe({
            mode: 9,
            max_list: -1,
            friends: [
                { id: '0', name: 'Zero' },
                { id: '12a', name: 'Letters' },
                { id: '123456789012345678901', name: 'Too long' },
                { id: '42', name: '  ', playing: { server_id: 'x' } },
                { id: '42', name: 'Duplicate' },
                { id: 43, name: 'N'.repeat(100), playing: { server_id: 's', map_name: 'm', spectator: 'yes' } },
            ],
            requests: { received: 'nope', sent: [{ id: '44', name: 'Sent' }, { id: '44', name: 'Again' }] },
        })
        expect(parsed).toEqual({
            mode: 2,
            max_list: null,
            friends: [
                { id: '42', name: '42', playing: null, online: false },
                { id: '43', name: 'N'.repeat(64), playing: { server_id: 's', map_name: 'm', spectator: false }, online: false },
            ],
            requests: { received: [], sent: [{ id: '44', name: 'Sent' }] },
            blocked: [],
            joinable: [],
        })
    })

    it('reads a friend as online only when online is true, and a missing online as offline', () => {
        const parsed = parseSyncMe({
            mode: 2,
            friends: [
                { id: '41', name: 'True', playing: null, online: true },
                { id: '42', name: 'Missing', playing: null },
                { id: '43', name: 'One', playing: null, online: 1 },
                { id: '44', name: 'Text', playing: null, online: 'true' },
                { id: '45', name: 'Null', playing: null, online: null },
                { id: '46', name: 'False', playing: null, online: false },
            ],
        })
        expect(parsed?.friends.map(friend => [friend.name, friend.online])).toEqual([
            ['True', true], ['Missing', false], ['One', false], ['Text', false], ['Null', false], ['False', false],
        ])
    })

    it('reads who you can play with, dropping anything unknown, duplicated or malformed', () => {
        const parsed = parseSyncMe({
            mode: 2,
            joinable: [
                { id: '41', answer: 'play' },
                { id: 42, answer: 'ask' },
                { id: '43', answer: 'friends' },
                { id: '44' },
                { id: '0', answer: 'play' },
                { id: '12a', answer: 'play' },
                { id: '41', answer: 'ask' },
                'play',
                null,
                { id: '45', answer: 'PLAY' },
                { id: '46', answer: 'play', name: 'Extra' },
            ],
        })
        expect(parsed?.joinable).toEqual([
            { id: '41', answer: 'play' },
            { id: '42', answer: 'ask' },
            { id: '46', answer: 'play' },
        ])
    })

    it('reads a missing or malformed joinable list as nobody', () => {
        expect(parseSyncMe({ mode: 2 })?.joinable).toEqual([])
        expect(parseSyncMe({ mode: 2, joinable: { id: '41', answer: 'play' } })?.joinable).toEqual([])
    })

    it('reads at most 1000 joinable players', () => {
        const joinable = Array.from({ length: 1200 }, (_, i) => ({ id: String(i + 1), answer: 'play' }))
        expect(parseSyncMe({ mode: 2, joinable })?.joinable).toHaveLength(1000)
    })

    it('reads requests that are not an object as none', () => {
        expect(parseSyncMe({ mode: 1, requests: [] })?.requests).toEqual({ received: [], sent: [] })
    })

    it('refuses a body that is not an object', () => {
        expect(parseSyncMe(null)).toBeNull()
        expect(parseSyncMe([])).toBeNull()
    })
})

describe('the /sync/me fetchers', () => {
    it('reads with the bearer', async () => {
        const fetchMock = stubFetch(200, BODY)
        await expect(fetchSyncMe('token-1')).resolves.toEqual(PARSED)
        const request = sent(fetchMock)
        expect(request.url).toBe(`${API_BASE_URL}/sync/me`)
        expect(request.method).toBe('GET')
        expect(request.headers.Authorization).toBe('Bearer token-1')
    })

    it.each([
        ['saveSyncMode', () => saveSyncMode('token-1', 4), 'PUT', '/sync/me/mode', JSON.stringify({ mode: 4 })],
        ['addFriend', () => addFriend('token-1', '900000000000000004'), 'PUT', '/sync/me/friends/900000000000000004', undefined],
        ['removeFriend', () => removeFriend('token-1', '900000000000000001'), 'DELETE', '/sync/me/friends/900000000000000001', undefined],
        ['blockPlayer', () => blockPlayer('token-1', '900000000000000004'), 'PUT', '/sync/me/blocks/900000000000000004', undefined],
        ['unblockPlayer', () => unblockPlayer('token-1', '900000000000000005'), 'DELETE', '/sync/me/blocks/900000000000000005', undefined],
    ] as const)('%s writes and answers the fresh body', async (_name, call, method, path, body) => {
        const fetchMock = stubFetch(200, BODY)
        await expect(call()).resolves.toEqual(PARSED)
        const request = sent(fetchMock)
        expect(request.url).toBe(`${API_BASE_URL}${path}`)
        expect(request.method).toBe(method)
        expect(request.body).toBe(body)
        expect(request.headers.Authorization).toBe('Bearer token-1')
    })

    it.each(['', '0', '12a', '1/../2', '1?x=2'])('refuses the target %j without a request', async id => {
        const fetchMock = stubFetch(200, BODY)
        await expect(addFriend('token-1', id)).rejects.toThrow(SYNC_ME_MESSAGES.invalid)
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it.each([
        [400, "You can't add yourself."],
        [404, 'No such player.'],
        [409, 'Your friends list or theirs is full.'],
        [429, 'Slow down.'],
        [503, "Friends can't be changed right now. Try again in a minute."],
    ])('a %i shows its message as is', async (status, message) => {
        stubFetch(status, { message })
        const error = await addFriend('token-1', '42').catch((e: unknown) => e)
        expect(error).toBeInstanceOf(SyncMeError)
        expect((error as SyncMeError).status).toBe(status)
        expect(syncMeErrorMessage(error)).toBe(message)
    })

    it.each([
        [400, SYNC_ME_MESSAGES.invalid],
        [404, SYNC_ME_MESSAGES.unknown],
        [409, SYNC_ME_MESSAGES.full],
        [429, SYNC_ME_MESSAGES.busy],
        [503, SYNC_ME_MESSAGES.unavailable],
        [500, 'Request failed (500)'],
    ])('a %i without a message gets a plain one', async (status, message) => {
        stubFetch(status, undefined)
        await expect(blockPlayer('token-1', '42')).rejects.toThrow(message)
    })

    it('a 401 asks to sign in again', async () => {
        stubFetch(401, { success: false, reason: 'Invalid token' })
        await expect(fetchSyncMe('token-1')).rejects.toThrow(SYNC_ME_MESSAGES.signedOut)
    })

    it('cuts a long message', async () => {
        stubFetch(400, { message: 'x'.repeat(500) })
        const error = await addFriend('token-1', '42').catch((e: unknown) => e)
        expect(syncMeErrorMessage(error)).toHaveLength(200)
    })

    it('a 200 that is not the contract is unreadable', async () => {
        stubFetch(200, ['nope'])
        await expect(fetchSyncMe('token-1')).rejects.toThrow(SYNC_ME_MESSAGES.unreadable)
    })

    it.each([
        ['markOnline', () => markOnline('token-1'), 'PUT', undefined],
        ['markOffline', () => markOffline('token-1'), 'DELETE', true],
    ] as const)('%s sends its method to /sync/me/online with the bearer and no body', async (_name, call, method, keepalive) => {
        const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
        vi.stubGlobal('fetch', fetchMock)
        await expect(call()).resolves.toBe(true)
        const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
        expect(url).toBe(`${API_BASE_URL}/sync/me/online`)
        expect(init.method).toBe(method)
        expect(init.body).toBeUndefined()
        expect(init.keepalive).toBe(keepalive)
        expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token-1')
    })

    it.each([
        ['markOnline', () => markOnline('token-1')],
        ['markOffline', () => markOffline('token-1')],
    ] as const)('%s never throws: a refusal or a network failure reads false', async (_name, call) => {
        for (const status of [401, 429, 500, 503]) {
            stubFetch(status, { message: 'nope' })
            await expect(call()).resolves.toBe(false)
        }
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
        await expect(call()).resolves.toBe(false)
    })

    it('markOnline hands its signal to the request', async () => {
        const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
        vi.stubGlobal('fetch', fetchMock)
        const controller = new AbortController()
        controller.abort()
        await markOnline('token-1', controller.signal)
        const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
        expect(init.signal?.aborted).toBe(true)
    })

    it('a network failure reads as unreachable', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
        const error = await fetchSyncMe('token-1').catch((e: unknown) => e)
        expect(syncMeErrorMessage(error)).toBe(SYNC_ME_MESSAGES.unreachable)
    })
})
