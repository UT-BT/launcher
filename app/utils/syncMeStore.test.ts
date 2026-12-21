import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PollerEnvironment } from './poller'
import { SyncMeError, type SyncMe } from './syncMe'
import { SYNC_ME_IDLE_REFRESH_MS, SYNC_ME_OPEN_REFRESH_MS, createSyncMeStore } from './syncMeStore'

const body = (name: string): SyncMe => ({
    mode: 2,
    max_list: 100,
    friends: [{ id: '42', name, playing: null, online: false }],
    requests: { received: [], sent: [] },
    blocked: [],
    joinable: [],
})

function fakeEnvironment() {
    let visible = true
    const listeners = new Set<() => void>()
    const environment: PollerEnvironment = {
        isVisible: () => visible,
        onVisibilityChange: listener => {
            listeners.add(listener)
            return () => listeners.delete(listener)
        },
    }
    const setVisible = (next: boolean) => {
        visible = next
        for (const listener of listeners) listener()
    }
    return { environment, setVisible }
}

function deferred<T>() {
    let resolve!: (value: T) => void
    let reject!: (error: unknown) => void
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
    return { promise, resolve, reject }
}

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    vi.useRealTimers()
})

describe('the /sync/me store', () => {
    it('reads on open, then every 30 s while visible, never while hidden', async () => {
        const read = vi.fn(async () => body('Ann'))
        const { environment, setVisible } = fakeEnvironment()
        const store = createSyncMeStore({ read, environment })

        const detach = store.attach('t', SYNC_ME_OPEN_REFRESH_MS)
        await vi.advanceTimersByTimeAsync(0)
        expect(read).toHaveBeenCalledTimes(1)
        expect(store.getSnapshot().data).toEqual(body('Ann'))

        await vi.advanceTimersByTimeAsync(SYNC_ME_OPEN_REFRESH_MS)
        expect(read).toHaveBeenCalledTimes(2)

        setVisible(false)
        await vi.advanceTimersByTimeAsync(SYNC_ME_OPEN_REFRESH_MS * 4)
        expect(read).toHaveBeenCalledTimes(2)

        setVisible(true)
        await vi.advanceTimersByTimeAsync(0)
        expect(read).toHaveBeenCalledTimes(3)

        detach()
        await vi.advanceTimersByTimeAsync(SYNC_ME_OPEN_REFRESH_MS * 4)
        expect(read).toHaveBeenCalledTimes(3)
    })

    it('waits for the window to show when it starts or gains an owner while hidden', async () => {
        const read = vi.fn(async () => body('Ann'))
        const { environment, setVisible } = fakeEnvironment()
        const store = createSyncMeStore({ read, environment })

        setVisible(false)
        store.attach('t', SYNC_ME_IDLE_REFRESH_MS)
        store.attach('t', SYNC_ME_OPEN_REFRESH_MS)
        await vi.advanceTimersByTimeAsync(SYNC_ME_IDLE_REFRESH_MS * 2)
        expect(read).not.toHaveBeenCalled()

        setVisible(true)
        await vi.advanceTimersByTimeAsync(0)
        expect(read).toHaveBeenCalledTimes(1)
        await vi.advanceTimersByTimeAsync(SYNC_ME_OPEN_REFRESH_MS)
        expect(read).toHaveBeenCalledTimes(2)
    })

    it('reads on the shortest cadence of its owners, and on open', async () => {
        const read = vi.fn(async () => body('Ann'))
        const store = createSyncMeStore({ read, environment: fakeEnvironment().environment })

        store.attach('t', SYNC_ME_IDLE_REFRESH_MS)
        await vi.advanceTimersByTimeAsync(0)
        expect(read).toHaveBeenCalledTimes(1)
        await vi.advanceTimersByTimeAsync(SYNC_ME_OPEN_REFRESH_MS)
        expect(read).toHaveBeenCalledTimes(1)

        const closeCard = store.attach('t', SYNC_ME_OPEN_REFRESH_MS)
        await vi.advanceTimersByTimeAsync(0)
        expect(read).toHaveBeenCalledTimes(2)
        await vi.advanceTimersByTimeAsync(SYNC_ME_OPEN_REFRESH_MS)
        expect(read).toHaveBeenCalledTimes(3)

        closeCard()
        await vi.advanceTimersByTimeAsync(SYNC_ME_OPEN_REFRESH_MS)
        expect(read).toHaveBeenCalledTimes(3)
        await vi.advanceTimersByTimeAsync(SYNC_ME_IDLE_REFRESH_MS - SYNC_ME_OPEN_REFRESH_MS)
        expect(read).toHaveBeenCalledTimes(4)
    })

    it('reads once for a page that is not live', async () => {
        const read = vi.fn(async () => body('Ann'))
        const store = createSyncMeStore({ read, environment: fakeEnvironment().environment })
        store.attach('t', null)
        store.attach('t', null)
        await vi.advanceTimersByTimeAsync(SYNC_ME_OPEN_REFRESH_MS * 3)
        expect(read).toHaveBeenCalledTimes(1)
        expect(store.getSnapshot()).toMatchObject({ token: 't', loaded: true, error: null })
    })

    it('a failed read keeps the lists and says why', async () => {
        const read = vi.fn()
            .mockResolvedValueOnce(body('Ann'))
            .mockRejectedValueOnce(new SyncMeError(503, "Friends can't be changed right now. Try again in a minute."))
        const store = createSyncMeStore({ read, environment: fakeEnvironment().environment })
        store.attach('t', SYNC_ME_OPEN_REFRESH_MS)
        await vi.advanceTimersByTimeAsync(0)
        await vi.advanceTimersByTimeAsync(SYNC_ME_OPEN_REFRESH_MS)
        expect(store.getSnapshot()).toMatchObject({
            data: body('Ann'),
            error: "Friends can't be changed right now. Try again in a minute.",
        })
    })

    it('a write answers the fresh body and a read that started before it cannot undo it', async () => {
        const slow = deferred<SyncMe>()
        const read = vi.fn(() => slow.promise)
        const store = createSyncMeStore({ read, environment: fakeEnvironment().environment })
        store.attach('t', SYNC_ME_OPEN_REFRESH_MS)
        await vi.advanceTimersByTimeAsync(0)

        await expect(store.write('t', async () => body('Bob'))).resolves.toBeNull()
        expect(store.getSnapshot().data).toEqual(body('Bob'))

        slow.resolve(body('Stale'))
        await vi.advanceTimersByTimeAsync(0)
        expect(store.getSnapshot().data).toEqual(body('Bob'))
    })

    it('a failed write returns its message and changes nothing', async () => {
        const store = createSyncMeStore({ read: async () => body('Ann'), environment: fakeEnvironment().environment })
        store.attach('t', null)
        await vi.advanceTimersByTimeAsync(0)
        const message = await store.write('t', async () => { throw new SyncMeError(409, 'Your Friends list is full.') })
        expect(message).toBe('Your Friends list is full.')
        expect(store.getSnapshot()).toMatchObject({ data: body('Ann'), error: null })
    })

    it('another account starts from nothing', async () => {
        const read = vi.fn(async (token: string) => body(token))
        const store = createSyncMeStore({ read, environment: fakeEnvironment().environment })
        store.attach('first', null)
        await vi.advanceTimersByTimeAsync(0)
        store.attach('second', null)
        expect(store.getSnapshot()).toEqual({ token: 'second', data: null, loaded: false, error: null })
        await vi.advanceTimersByTimeAsync(0)
        expect(store.getSnapshot().data).toEqual(body('second'))
    })
})
