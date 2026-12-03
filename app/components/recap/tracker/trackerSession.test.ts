import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
    startView: vi.fn(),
    patchView: vi.fn(),
}))
const telemetry = vi.hoisted(() => ({
    getTelemetryConsent: vi.fn(),
    getVisitorId: vi.fn(),
}))

vi.mock('./trackerApi', () => api)
vi.mock('@/app/utils/telemetry', () => telemetry)

const { createTrackerSession } = await import('./trackerSession')
const { PROGRESS_BATCH_MS } = await import('./trackerView')

const SIGNED_IN = { source: 'self', slideCount: 5, accessToken: 'token' } as const
const ANONYMOUS = { source: 'link', slideCount: 5, accessToken: '' } as const
const PLAYER = '900000000010000001'

beforeEach(() => {
    vi.useFakeTimers()
    api.startView.mockReset().mockResolvedValue({ id: 'view-1' })
    api.patchView.mockReset().mockResolvedValue({})
    telemetry.getTelemetryConsent.mockReset().mockReturnValue(null)
    telemetry.getVisitorId.mockReset().mockReturnValue(null)
})

afterEach(() => {
    vi.useRealTimers()
})

describe('createTrackerSession', () => {
    it('starts one view after a start, close and start in the same tick', async () => {
        const session = createTrackerSession(2026, PLAYER)
        session.start(SIGNED_IN)
        session.close()
        session.start(SIGNED_IN)
        await vi.runAllTimersAsync()
        expect(api.startView).toHaveBeenCalledTimes(1)
        expect(api.startView).toHaveBeenCalledWith('token', 2026, PLAYER, { source: 'self', slide_count: 5 })
    })

    it('sends progress recorded before the view started once it starts', async () => {
        const session = createTrackerSession(2026, PLAYER)
        session.record({ kind: 'progress', slide: 'intro' })
        session.start(SIGNED_IN)
        await vi.runAllTimersAsync()
        expect(api.patchView).toHaveBeenCalledWith('token', 'view-1', { furthest_slide: 'intro' }, false)
    })

    it('batches fast progress into one write', async () => {
        const session = createTrackerSession(2026, PLAYER)
        session.start(SIGNED_IN)
        await vi.runAllTimersAsync()
        session.record({ kind: 'progress', slide: 'intro' })
        session.record({ kind: 'progress', slide: 'opening' })
        session.record({ kind: 'progress', slide: 'time' })
        expect(api.patchView).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(PROGRESS_BATCH_MS)
        expect(api.patchView).toHaveBeenCalledTimes(1)
        expect(api.patchView).toHaveBeenCalledWith('token', 'view-1', { furthest_slide: 'time' }, false)
    })

    it('flushes pending progress with keepalive on close', async () => {
        const session = createTrackerSession(2026, PLAYER)
        session.start(SIGNED_IN)
        await vi.runAllTimersAsync()
        session.record({ kind: 'progress', slide: 'maps' })
        session.close()
        expect(api.patchView).toHaveBeenCalledWith('token', 'view-1', { furthest_slide: 'maps' }, true)
        await vi.runAllTimersAsync()
        expect(api.patchView).toHaveBeenCalledTimes(1)
    })

    it('flushes with keepalive when the view starts after the story closed', async () => {
        let resolve: (view: { id: string }) => void = () => undefined
        api.startView.mockReturnValue(new Promise(done => {
            resolve = done
        }))
        const session = createTrackerSession(2026, PLAYER)
        session.start(SIGNED_IN)
        await vi.advanceTimersByTimeAsync(0)
        session.record({ kind: 'progress', slide: 'summary' })
        session.close()
        resolve({ id: 'view-2' })
        await vi.runAllTimersAsync()
        expect(api.patchView).toHaveBeenCalledWith('token', 'view-2', { furthest_slide: 'summary', finished: true }, true)
    })

    it('flushes with keepalive when the view starts after the page was hidden', async () => {
        let resolve: (view: { id: string }) => void = () => undefined
        api.startView.mockReturnValue(new Promise(done => {
            resolve = done
        }))
        const session = createTrackerSession(2026, PLAYER)
        session.start(SIGNED_IN)
        await vi.advanceTimersByTimeAsync(0)
        session.record({ kind: 'progress', slide: 'maps' })
        session.flush(true)
        resolve({ id: 'view-3' })
        await vi.advanceTimersByTimeAsync(0)
        expect(api.patchView).toHaveBeenCalledWith('token', 'view-3', { furthest_slide: 'maps' }, true)
    })

    it('sends downloads and copies right away', async () => {
        const session = createTrackerSession(2026, PLAYER)
        session.start(SIGNED_IN)
        await vi.runAllTimersAsync()
        session.record({ kind: 'download' })
        session.record({ kind: 'copy' })
        expect(api.patchView.mock.calls.map(call => call[2])).toEqual([{ card_download: true }, { link_copy: true }])
    })

    it('sends nothing for an anonymous viewer without consent', async () => {
        telemetry.getTelemetryConsent.mockReturnValue('denied')
        telemetry.getVisitorId.mockReturnValue('1b4e28ba-2fa1-41d2-883f-0016d3cca427')
        const session = createTrackerSession(2026, PLAYER)
        session.start(ANONYMOUS)
        await vi.runAllTimersAsync()
        session.record({ kind: 'progress', slide: 'summary' })
        session.record({ kind: 'download' })
        session.close()
        expect(api.startView).not.toHaveBeenCalled()
        expect(api.patchView).not.toHaveBeenCalled()
    })

    it('sends the visitor id for an anonymous viewer with consent', async () => {
        telemetry.getTelemetryConsent.mockReturnValue('granted')
        telemetry.getVisitorId.mockReturnValue('1b4e28ba-2fa1-41d2-883f-0016d3cca427')
        const session = createTrackerSession(2026, PLAYER)
        session.start(ANONYMOUS)
        await vi.runAllTimersAsync()
        expect(api.startView).toHaveBeenCalledWith('', 2026, PLAYER, { source: 'link', slide_count: 5, session: '1b4e28ba-2fa1-41d2-883f-0016d3cca427' })
    })

    it.each([
        { name: 'a null view', start: () => Promise.resolve(null) },
        { name: 'a failed start', start: () => Promise.reject(new Error('offline')) },
    ])('$name makes the session a no-op', async ({ start }) => {
        api.startView.mockImplementation(start)
        const session = createTrackerSession(2026, PLAYER)
        session.start(SIGNED_IN)
        await vi.runAllTimersAsync()
        session.record({ kind: 'progress', slide: 'summary' })
        session.record({ kind: 'copy' })
        session.close()
        await vi.runAllTimersAsync()
        expect(api.patchView).not.toHaveBeenCalled()
    })
})
