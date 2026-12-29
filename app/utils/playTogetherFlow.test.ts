import { describe, expect, it, vi } from 'vitest'
import type { Server } from '@/app/utils/server-utils'
import { SyncMeError } from '@/app/utils/syncMe'
import type { HoldStart, HoldStatus } from '@/app/utils/syncHolds'
import type { JoinResult } from '@/app/utils/serverJoin'
import {
    FLOW_MESSAGES, HOLD_WAIT_MS, LINK_POLL_MS, LINK_WAIT_MS, REGION_TRIES, runInRegion, runPlayTogether, watchLink,
    type FlowDeps, type FlowOutcome, type LinkDeps,
} from './playTogetherFlow'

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

const NORWAY = { ...SERVER, hostname: '[UTBT.NET] - BunnyTrack Certified Server #1 (Norway)', region: 'Norway' } as Server

async function run(deps: FlowDeps, signal = new AbortController().signal, server = SERVER) {
    const steps: number[] = []
    const outcome = await runPlayTogether(deps, { server, target: TARGET }, done => steps.push(done), signal)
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

    it('names the server when it is not available, whether the hold is refused or ends offline', async () => {
        const refusedHold = fakeDeps({ start: new SyncMeError(404, "That server isn't available right now.") })
        expect((await run(refusedHold.deps, undefined, NORWAY)).outcome)
            .toEqual({ status: 'failed', error: { kind: 'offline', message: "NO 1 isn't available right now." } })
        const endedHold = fakeDeps({ reads: [{ state: 'failed', reason: 'offline' }] })
        expect((await run(endedHold.deps, undefined, NORWAY)).outcome)
            .toEqual({ status: 'failed', error: { kind: 'offline', message: "NO 1 isn't available right now." } })
        const lostRead = fakeDeps({ reads: [new SyncMeError(404, "That server isn't available right now.")] })
        expect((await run(lostRead.deps, undefined, NORWAY)).outcome)
            .toEqual({ status: 'failed', error: { kind: 'offline', message: "NO 1 isn't available right now." } })
    })

    it('names a server outside any region by its name', async () => {
        const named = { ...SERVER, hostname: 'Somebody Else', region: null } as Server
        const { deps } = fakeDeps({ start: new SyncMeError(404, "That server isn't available right now.") })
        expect((await run(deps, undefined, named)).outcome)
            .toEqual({ status: 'failed', error: { kind: 'offline', message: "Somebody Else isn't available right now." } })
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

describe('the optional partner', () => {
    const play = (deps: FlowDeps, id: string | null, signal = new AbortController().signal) =>
        runPlayTogether(deps, { server: SERVER, target: { id, mapName: 'CTF-BT-Their' } }, () => undefined, signal)

    it('starts with the hold alone when there is nobody to link with', async () => {
        const { deps } = fakeDeps({ start: { hold: HOLD, state: 'ready' } })
        expect(await play(deps, null)).toEqual({ status: 'started' })
        expect(deps.createHold).toHaveBeenCalledWith({ serverId: 'srv-4', mapName: 'CTF-BT-Their' }, expect.any(AbortSignal))
        expect(vi.mocked(deps.launch).mock.calls).toStrictEqual([[SERVER, { syncHold: HOLD }]])
    })

    it('asks right before the start whether the partner is still there, and links only then', async () => {
        const { deps } = fakeDeps({ reads: [{ state: 'ready', reason: null }] })
        const partnerStays = vi.fn(async () => {
            expect(deps.readHold).toHaveBeenCalledTimes(1)
            return true
        })
        expect(await play({ ...deps, partnerStays }, '42')).toEqual({ status: 'started' })
        expect(partnerStays).toHaveBeenCalledWith('42', expect.any(AbortSignal))
        expect(deps.launch).toHaveBeenCalledWith(SERVER, { syncHold: HOLD, syncJoin: '42-4821' })
    })

    it('starts with the hold alone, without an error, when the partner has left', async () => {
        const { deps } = fakeDeps({ start: { hold: HOLD, state: 'ready' } })
        expect(await play({ ...deps, partnerStays: async () => false }, '42')).toEqual({ status: 'started' })
        expect(vi.mocked(deps.launch).mock.calls).toStrictEqual([[SERVER, { syncHold: HOLD }]])
    })

    it('never starts on a server of the group the partner was in once they have left', async () => {
        const { deps } = fakeDeps({ start: { hold: HOLD, state: 'ready' } })
        const grouped: Server = { ...SERVER, sync_group: { id: 9, map_name: 'CTF-BT-Their', member_count: 2 } }
        const outcome = await runPlayTogether(
            { ...deps, partnerStays: async () => false },
            { server: grouped, target: { id: '42', mapName: 'CTF-BT-Their' } },
            () => undefined,
            new AbortController().signal,
        )
        expect(outcome).toEqual({ status: 'failed', error: { kind: 'partner_left', message: FLOW_MESSAGES.noneLeft } })
        expect(deps.launch).not.toHaveBeenCalled()
    })

    it('never starts the game when it is cancelled during that check', async () => {
        const controller = new AbortController()
        const { deps } = fakeDeps({ start: { hold: HOLD, state: 'ready' } })
        const partnerStays = async () => {
            controller.abort()
            return false
        }
        expect(await play({ ...deps, partnerStays }, '42', controller.signal)).toEqual({ status: 'cancelled' })
        expect(deps.launch).not.toHaveBeenCalled()
    })
})

const LISTED = [{ id: 'listed' } as Server]

function linkDeps(reads: (boolean | Error)[], onSleep: (clock: number) => void = () => undefined) {
    let clock = 0
    const sleeps: number[] = []
    const readAt: number[] = []
    const answers = [...reads]
    const deps: LinkDeps = {
        readServers: vi.fn(async () => {
            readAt.push(clock)
            const next = answers.length > 1 ? answers.shift()! : answers[0] ?? false
            if (next instanceof Error) throw next
            return next ? LISTED : []
        }),
        sleep: vi.fn(async (ms: number) => {
            sleeps.push(ms)
            clock += ms
            onSleep(clock)
        }),
        now: () => clock,
    }
    const isLinked = (servers: Server[]) => servers === LISTED
    return { deps, isLinked, sleeps, readAt, clock: () => clock }
}

describe('the confirmed link', () => {
    it('reads the server list every 5 s and is done on the first list that shows the link', async () => {
        const { deps, isLinked, sleeps, readAt } = linkDeps([false, false, true])
        expect(await watchLink(deps, isLinked, new AbortController().signal)).toBe('linked')
        expect(readAt).toEqual([5000, 10_000, 15_000])
        expect(sleeps).toEqual([5000, 5000, 5000])
    })

    it('never reads faster than every 5 s, the first read included', async () => {
        const { deps, isLinked, readAt } = linkDeps([false])
        await watchLink(deps, isLinked, new AbortController().signal)
        expect(readAt[0]).toBeGreaterThanOrEqual(LINK_POLL_MS)
        for (let i = 1; i < readAt.length; i++) expect(readAt[i] - readAt[i - 1]).toBeGreaterThanOrEqual(LINK_POLL_MS)
    })

    it('gives up after 2 minutes with the link never seen', async () => {
        const { deps, isLinked, readAt, clock } = linkDeps([false])
        expect(await watchLink(deps, isLinked, new AbortController().signal)).toBe('timeout')
        expect(LINK_WAIT_MS).toBe(120_000)
        expect(readAt).toHaveLength(24)
        expect(readAt.at(-1)).toBe(120_000)
        expect(clock()).toBe(120_000)
    })

    it('waits for the next read after a failed one', async () => {
        const { deps, isLinked, readAt } = linkDeps([new Error('offline'), true])
        expect(await watchLink(deps, isLinked, new AbortController().signal)).toBe('linked')
        expect(readAt).toEqual([5000, 10_000])
    })

    it('stops reading when the window closes', async () => {
        const controller = new AbortController()
        const { deps, isLinked, readAt } = linkDeps([false], clock => {
            if (clock === 15_000) controller.abort()
        })
        expect(await watchLink(deps, isLinked, controller.signal)).toBe('cancelled')
        expect(readAt).toEqual([5000, 10_000])
    })

    it('drops a read that lands after the window closed', async () => {
        const controller = new AbortController()
        const { deps, isLinked } = linkDeps([true])
        deps.readServers = vi.fn(async () => {
            controller.abort()
            return LISTED
        })
        expect(await watchLink(deps, isLinked, controller.signal)).toBe('cancelled')
    })
})

const REGION = ['de-1', 'de-2', 'de-3', 'de-4', 'de-5'].map(id => ({ id }) as Server)

const fail = (kind: 'taken' | 'offline' | 'unknown_map' | 'timeout' | 'expired' | 'other', message = `${kind} message`): FlowOutcome =>
    ({ status: 'failed', error: { kind, message } })

async function tryRegion(outcomes: FlowOutcome[], {
    servers = REGION,
    failedBefore = new Set<string>(),
    signal = new AbortController().signal,
    onAttempt = (_n: number) => {},
} = {}) {
    const tried: string[] = []
    const next = (failed: ReadonlySet<string>) => servers.find(server => !failed.has(server.id) && !failedBefore.has(server.id)) ?? null
    const result = await runInRegion(next, async (server, n) => {
        tried.push(`${n} ${server.id}`)
        onAttempt(n)
        return outcomes.shift() ?? { status: 'started' }
    }, signal)
    return { ...result, tried, failed: [...result.failed] }
}

describe('Play together in a region', () => {
    it('plays on the first server it picks when that works', async () => {
        const { outcome, tried, failed } = await tryRegion([{ status: 'started' }])
        expect(outcome).toEqual({ status: 'started' })
        expect(tried).toEqual(['1 de-1'])
        expect(failed).toEqual([])
    })

    it('tries the next server in the region when the hold is taken, offline, cannot load the map or times out', async () => {
        for (const kind of ['taken', 'offline', 'unknown_map', 'timeout'] as const) {
            const { outcome, tried, failed } = await tryRegion([fail(kind)])
            expect(outcome).toEqual({ status: 'started' })
            expect(tried).toEqual(['1 de-1', '2 de-2'])
            expect(failed).toEqual(['de-1'])
        }
    })

    it('stops after three servers with the last error, every one marked failed', async () => {
        expect(REGION_TRIES).toBe(3)
        const { outcome, tried, failed } = await tryRegion([fail('taken'), fail('offline'), fail('timeout', 'too slow'), { status: 'started' }])
        expect(outcome).toEqual(fail('timeout', 'too slow'))
        expect(tried).toEqual(['1 de-1', '2 de-2', '3 de-3'])
        expect(failed).toEqual(['de-1', 'de-2', 'de-3'])
    })

    it('stops with the last error when the region has no other server, skipping servers that failed before', async () => {
        const { outcome, tried, failed } = await tryRegion([fail('taken', 'first'), fail('offline', 'second')], {
            servers: REGION.slice(0, 3), failedBefore: new Set(['de-1']),
        })
        expect(outcome).toEqual(fail('offline', 'second'))
        expect(tried).toEqual(['1 de-2', '2 de-3'])
        expect(failed).toEqual(['de-2', 'de-3'])
    })

    it('does not try again on an expired hold, an unreachable service or a failed launch', async () => {
        for (const kind of ['expired', 'other'] as const) {
            const { outcome, tried, failed } = await tryRegion([fail(kind)])
            expect(outcome).toEqual(fail(kind))
            expect(tried).toEqual(['1 de-1'])
            expect(failed).toEqual([])
        }
    })

    it('says so when the region has no free server left', async () => {
        const { outcome, tried } = await tryRegion([], { servers: [] })
        expect(outcome).toEqual(fail('other', FLOW_MESSAGES.noneLeft))
        expect(FLOW_MESSAGES.noneLeft).toBe('No free server is left in that region. Pick another one.')
        expect(tried).toEqual([])
    })

    it('stops at once on Cancel, during a try or between two', async () => {
        const during = await tryRegion([fail('taken'), { status: 'cancelled' }])
        expect(during.outcome).toEqual({ status: 'cancelled' })
        expect(during.tried).toEqual(['1 de-1', '2 de-2'])

        const controller = new AbortController()
        const between = await tryRegion([fail('taken')], { signal: controller.signal, onAttempt: () => controller.abort() })
        expect(between.outcome).toEqual({ status: 'cancelled' })
        expect(between.tried).toEqual(['1 de-1'])
    })
})
