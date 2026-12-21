import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ONLINE_HEARTBEAT_MS, createOnlineHeartbeat, type PresenceEnvironment } from './useOnlineHeartbeat'

function fakeEnvironment(visible: boolean) {
    const pageHides = new Set<() => void>()
    const environment: PresenceEnvironment = {
        isVisible: () => visible,
        onVisibilityChange: () => () => undefined,
        onPageHide: listener => {
            pageHides.add(listener)
            return () => {
                pageHides.delete(listener)
            }
        },
    }
    return {
        environment,
        hidePage: () => {
            for (const listener of [...pageHides]) listener()
        },
        pageHideListeners: () => pageHides.size,
    }
}

function heartbeatOn({ desktop = true, visible = true, beatResult = Promise.resolve(true) as Promise<unknown> } = {}) {
    const page = fakeEnvironment(visible)
    const beat = vi.fn((_token: string, _signal: AbortSignal) => beatResult)
    const leave = vi.fn((_token: string) => Promise.resolve(true))
    const heartbeat = createOnlineHeartbeat({ desktop, beat, leave, environment: page.environment })
    const beatTokens = () => beat.mock.calls.map(([token]) => token)
    const leaveTokens = () => leave.mock.calls.map(([token]) => token)
    return { heartbeat, beat, leave, beatTokens, leaveTokens, ...page }
}

const minutes = (count: number) => count * 60_000

beforeEach(() => {
    vi.useFakeTimers()
})

afterEach(() => {
    vi.useRealTimers()
})

describe('the online heartbeat', () => {
    it('beats once a minute', () => {
        expect(ONLINE_HEARTBEAT_MS).toBe(60_000)
    })

    it('on the desktop app, beats at once and then every minute with the token', async () => {
        const { heartbeat, beatTokens } = heartbeatOn()
        heartbeat.attach('token-1')
        expect(beatTokens()).toEqual(['token-1'])

        await vi.advanceTimersByTimeAsync(ONLINE_HEARTBEAT_MS - 1)
        expect(beatTokens()).toHaveLength(1)
        await vi.advanceTimersByTimeAsync(1)
        expect(beatTokens()).toEqual(['token-1', 'token-1'])
        await vi.advanceTimersByTimeAsync(minutes(3))
        expect(beatTokens()).toHaveLength(5)
    })

    it('keeps beating while the window is hidden in the tray or minimised', async () => {
        const { heartbeat, beatTokens } = heartbeatOn({ visible: false })
        heartbeat.attach('token-1')

        await vi.advanceTimersByTimeAsync(minutes(5))

        expect(beatTokens()).toHaveLength(6)
    })

    it('on the web, never beats and never leaves', async () => {
        const { heartbeat, beat, leave, hidePage, pageHideListeners } = heartbeatOn({ desktop: false })
        const detach = heartbeat.attach('token-1')
        await vi.advanceTimersByTimeAsync(minutes(5))
        hidePage()
        detach()
        await vi.advanceTimersByTimeAsync(minutes(1))

        expect(beat).not.toHaveBeenCalled()
        expect(leave).not.toHaveBeenCalled()
        expect(pageHideListeners()).toBe(0)
    })

    it('signed out, sends nothing', async () => {
        const { heartbeat, beat, leave } = heartbeatOn()
        const detachNull = heartbeat.attach(null)
        const detachUndefined = heartbeat.attach(undefined)
        await vi.advanceTimersByTimeAsync(minutes(5))
        detachNull()
        detachUndefined()
        await vi.advanceTimersByTimeAsync(minutes(1))

        expect(beat).not.toHaveBeenCalled()
        expect(leave).not.toHaveBeenCalled()
    })

    it('unmounting stops the beats and tells the service you left, once', async () => {
        const { heartbeat, beatTokens, leaveTokens, pageHideListeners } = heartbeatOn()
        const detach = heartbeat.attach('token-1')
        await vi.advanceTimersByTimeAsync(minutes(1))
        expect(beatTokens()).toHaveLength(2)

        detach()
        detach()
        await vi.advanceTimersByTimeAsync(minutes(5))

        expect(beatTokens()).toHaveLength(2)
        expect(leaveTokens()).toEqual(['token-1'])
        expect(pageHideListeners()).toBe(0)
    })

    it('a new token restarts the beats with it at once and nobody leaves', async () => {
        const { heartbeat, beatTokens, leave } = heartbeatOn()
        const detach = heartbeat.attach('token-1')
        await vi.advanceTimersByTimeAsync(minutes(1) / 2)

        detach()
        heartbeat.attach('token-2')
        await vi.advanceTimersByTimeAsync(minutes(1))

        expect(beatTokens()).toEqual(['token-1', 'token-2', 'token-2'])
        expect(leave).not.toHaveBeenCalled()
    })

    it('mounting again straight away, as React does in development, does not leave', async () => {
        const { heartbeat, leave, beatTokens } = heartbeatOn()
        heartbeat.attach('token-1')()
        heartbeat.attach('token-1')
        await vi.advanceTimersByTimeAsync(minutes(2))

        expect(leave).not.toHaveBeenCalled()
        expect(beatTokens()).toEqual(['token-1', 'token-1', 'token-1', 'token-1'])
    })

    it('a second attach replaces the first, so only one heartbeat ever runs', async () => {
        const { heartbeat, beatTokens, leave, pageHideListeners } = heartbeatOn()
        const detachFirst = heartbeat.attach('token-1')
        heartbeat.attach('token-2')
        await vi.advanceTimersByTimeAsync(minutes(1))

        detachFirst()
        await vi.advanceTimersByTimeAsync(minutes(1))

        expect(beatTokens()).toEqual(['token-1', 'token-2', 'token-2', 'token-2'])
        expect(leave).not.toHaveBeenCalled()
        expect(pageHideListeners()).toBe(1)
    })

    it('closing or reloading the window tells the service you left at once', () => {
        const { heartbeat, leaveTokens, hidePage } = heartbeatOn()
        heartbeat.attach('token-1')

        hidePage()

        expect(leaveTokens()).toEqual(['token-1'])
    })

    it('a failed beat is never surfaced and the next one still goes', async () => {
        const { heartbeat, beat } = heartbeatOn({ beatResult: Promise.reject(new TypeError('Failed to fetch')) })
        heartbeat.attach('token-1')

        await vi.advanceTimersByTimeAsync(minutes(2))

        expect(beat).toHaveBeenCalledTimes(3)
    })
})
