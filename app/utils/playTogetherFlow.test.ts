import { describe, expect, it, vi } from 'vitest'
import type { Server } from '@/app/utils/server-utils'
import { SyncMeError } from '@/app/utils/syncMe'
import type { HoldStart, HoldStatus } from '@/app/utils/syncHolds'
import type { JoinResult } from '@/app/utils/serverJoin'
import { FLOW_MESSAGES, HOLD_WAIT_MS, runPlayTogether, type FlowDeps } from './playTogetherFlow'

const HOLD = '0123456789abcdef'

const SERVER = { id: 'srv-4', ip: '192.0.2.4', hostport: 7777, map_name: 'CTF-BT-Other' } as Server

const TARGET = { id: '42', name: 'Ann', serverId: 'srv-1', mapName: 'CTF-BT-Their' }

function fakeDeps({
    start = { hold: HOLD, state: 'switching' } as HoldStart | Error,
    reads = [] as (HoldStatus | Error)[],
    launch = { status: 'launched' } as JoinResult | Error,
} = {}) {
    let clock = 0
    const sleeps: number[] = []
    const deps: FlowDeps = {
        createHold: vi.fn(async () => {
            if (start instanceof Error) throw start
            return start
        }),
        readHold: vi.fn(async () => {
            const next = reads.length > 1 ? reads.shift()! : reads[0] ?? { state: 'switching', reason: null }
            if (next instanceof Error) throw next
            return next
        }),
        launch: vi.fn(async () => {
            if (launch instanceof Error) throw launch
            return launch
        }),
        sleep: vi.fn(async (ms: number) => {
            sleeps.push(ms)
            clock += ms
        }),
        now: () => clock,
        nonce: () => 4821,
    }
    return { deps, sleeps, clock: () => clock }
}

async function run(deps: FlowDeps, signal = new AbortController().signal) {
    const steps: number[] = []
    const outcome = await runPlayTogether(deps, { server: SERVER, target: TARGET }, done => steps.push(done), signal)
    return { outcome, steps }
}

describe('Play together after the click', () => {
    it('holds the server, waits for it to switch, then launches with the hold and the join option', async () => {
        const { deps, sleeps } = fakeDeps({ reads: [{ state: 'switching', reason: null }, { state: 'ready', reason: null }] })
        const { outcome, steps } = await run(deps)
        expect(deps.createHold).toHaveBeenCalledWith({ serverId: 'srv-4', mapName: 'CTF-BT-Their' }, expect.any(AbortSignal))
        expect(deps.readHold).toHaveBeenCalledTimes(2)
        expect(sleeps).toEqual([1000, 1000])
        expect(deps.launch).toHaveBeenCalledWith(SERVER, { syncHold: HOLD, syncJoin: '42-4821' })
        expect(steps).toEqual([1, 2, 3])
        expect(outcome).toEqual({ status: 'started' })
    })

    it('launches at once when the server is ready straight away', async () => {
        const { deps } = fakeDeps({ start: { hold: HOLD, state: 'ready' } })
        const { outcome, steps } = await run(deps)
        expect(deps.readHold).not.toHaveBeenCalled()
        expect(steps).toEqual([1, 2, 3])
        expect(outcome).toEqual({ status: 'started' })
    })

    it.each([
        [new SyncMeError(409, 'That server was just taken. Pick another one.'), 'taken', 'That server was just taken. Pick another one.'],
        [new SyncMeError(404, "That server isn't available right now."), 'offline', "That server isn't available right now."],
        [new SyncMeError(503, 'Play together is paused for a minute.'), 'other', 'Play together is paused for a minute.'],
        [new SyncMeError(429, 'Too many changes at once. Try again in a minute.'), 'other', 'Too many changes at once. Try again in a minute.'],
        [new TypeError('Failed to fetch'), 'other', FLOW_MESSAGES.unreachable],
    ])('stops when the hold is refused: %s', async (error, kind, message) => {
        const { deps } = fakeDeps({ start: error })
        const { outcome, steps } = await run(deps)
        expect(outcome).toEqual({ status: 'failed', error: { kind, message } })
        expect(steps).toEqual([])
        expect(deps.launch).not.toHaveBeenCalled()
    })

    it.each([
        [{ state: 'failed', reason: 'taken' }, 'taken', 'That server was just taken. Pick another one.'],
        [{ state: 'failed', reason: 'offline' }, 'offline', "That server isn't available right now."],
        [{ state: 'failed', reason: 'unknown_map' }, 'unknown_map', "That server can't load Their. Pick another one."],
        [{ state: 'failed', reason: null }, 'other', FLOW_MESSAGES.failed],
        [{ state: 'expired', reason: null }, 'expired', FLOW_MESSAGES.expired],
    ] as [HoldStatus, string, string][])('stops when the hold ends as %j', async (status, kind, message) => {
        const { deps } = fakeDeps({ reads: [status] })
        const { outcome, steps } = await run(deps)
        expect(outcome).toEqual({ status: 'failed', error: { kind, message } })
        expect(steps).toEqual([1])
        expect(deps.launch).not.toHaveBeenCalled()
    })

    it('stops when reading the hold is refused, with its message', async () => {
        const { deps } = fakeDeps({ reads: [new SyncMeError(503, 'Play together is paused for a minute.')] })
        const { outcome } = await run(deps)
        expect(outcome).toEqual({ status: 'failed', error: { kind: 'other', message: 'Play together is paused for a minute.' } })
    })

    it('keeps polling through a network blip', async () => {
        const { deps } = fakeDeps({ reads: [new TypeError('Failed to fetch'), { state: 'ready', reason: null }] })
        const { outcome } = await run(deps)
        expect(deps.readHold).toHaveBeenCalledTimes(2)
        expect(outcome).toEqual({ status: 'started' })
    })

    it('polls once a second and gives up at 60 s', async () => {
        const { deps, sleeps, clock } = fakeDeps()
        const { outcome } = await run(deps)
        expect(HOLD_WAIT_MS).toBe(60_000)
        expect(deps.readHold).toHaveBeenCalledTimes(60)
        expect(sleeps.every(ms => ms === 1000)).toBe(true)
        expect(clock()).toBe(60_000)
        expect(outcome).toEqual({ status: 'failed', error: { kind: 'timeout', message: FLOW_MESSAGES.timeout } })
        expect(deps.launch).not.toHaveBeenCalled()
    })

    it('stops polling on cancel and never launches', async () => {
        const controller = new AbortController()
        const { deps } = fakeDeps()
        vi.mocked(deps.readHold).mockImplementation(async () => {
            if (vi.mocked(deps.readHold).mock.calls.length === 3) controller.abort()
            return { state: 'switching', reason: null }
        })
        const { outcome } = await run(deps, controller.signal)
        expect(outcome).toEqual({ status: 'cancelled' })
        expect(deps.readHold).toHaveBeenCalledTimes(3)
        expect(deps.launch).not.toHaveBeenCalled()
    })

    it('does nothing after a cancel while the hold is being asked for', async () => {
        const controller = new AbortController()
        const { deps } = fakeDeps()
        vi.mocked(deps.createHold).mockImplementation(async () => {
            controller.abort()
            return { hold: HOLD, state: 'ready' }
        })
        const { outcome, steps } = await run(deps, controller.signal)
        expect(outcome).toEqual({ status: 'cancelled' })
        expect(steps).toEqual([])
        expect(deps.launch).not.toHaveBeenCalled()
    })

    it('stops with the launch error, or when another Join is still starting', async () => {
        const failed = fakeDeps({ start: { hold: HOLD, state: 'ready' }, launch: new Error('UT99 install path not found') })
        expect((await run(failed.deps)).outcome).toEqual({ status: 'failed', error: { kind: 'other', message: 'UT99 install path not found' } })
        const busy = fakeDeps({ start: { hold: HOLD, state: 'ready' }, launch: { status: 'busy' } })
        expect((await run(busy.deps)).outcome).toEqual({ status: 'failed', error: { kind: 'other', message: FLOW_MESSAGES.busy } })
    })
})
