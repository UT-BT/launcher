import { displayMapName } from '@/app/utils/format'
import { syncJoinValue } from '@/app/utils/playTogether'
import { serverLabel, serverSyncGroup, type Server } from '@/app/utils/server-utils'
import type { JoinOptions, JoinResult } from '@/app/utils/serverJoin'
import { SyncMeError } from '@/app/utils/syncMe'
import { HOLD_MESSAGES, type HoldStart, type HoldStatus } from '@/app/utils/syncHolds'

export const HOLD_POLL_MS = 1000
export const HOLD_WAIT_MS = 60_000
export const LINK_POLL_MS = 5000
export const LINK_WAIT_MS = 120_000

export const FLOW_MESSAGES = {
    unreachable: "Play together can't be reached right now. Try again in a minute.",
    failed: "That server couldn't be set up. Pick another one.",
    expired: 'The hold ran out before the game started. Try again.',
    timeout: "That server didn't get ready in time. Pick another one.",
    busy: 'Another Join is still starting. Try again in a moment.',
    noneLeft: 'No free server is left in that region. Pick another one.',
} as const

export type FlowErrorKind = 'taken' | 'offline' | 'unknown_map' | 'expired' | 'timeout' | 'partner_left' | 'other'

export interface FlowError {
    kind: FlowErrorKind
    message: string
}

export type FlowOutcome =
    | { status: 'started' }
    | { status: 'failed'; error: FlowError }
    | { status: 'cancelled' }

export interface FlowTarget {
    id: string | null
    mapName: string
}

export interface FlowDeps {
    createHold: (target: { serverId: string; mapName: string }, signal: AbortSignal) => Promise<HoldStart>
    readHold: (hold: string, signal: AbortSignal) => Promise<HoldStatus>
    partnerStays?: (id: string, signal: AbortSignal) => Promise<boolean>
    launch: (server: Server, options: JoinOptions) => Promise<JoinResult>
    sleep: (ms: number, signal: AbortSignal) => Promise<void>
    now: () => number
    nonce: () => number
}

export function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise(resolve => {
        if (signal.aborted) return resolve()
        const done = () => {
            clearTimeout(timer)
            signal.removeEventListener('abort', done)
            resolve()
        }
        const timer = setTimeout(done, ms)
        signal.addEventListener('abort', done, { once: true })
    })
}

const failed = (kind: FlowErrorKind, message: string): FlowOutcome => ({ status: 'failed', error: { kind, message } })

export function offlineMessage(server: Pick<Server, 'hostname' | 'region'>): string {
    const name = server.hostname ? serverLabel(server) : ''
    return name ? `${name} isn't available right now.` : HOLD_MESSAGES.offline
}

function refused(error: unknown, server: Server): FlowOutcome {
    if (!(error instanceof SyncMeError)) return failed('other', FLOW_MESSAGES.unreachable)
    if (error.status === 409) return failed('taken', HOLD_MESSAGES.taken)
    if (error.status === 404) return failed('offline', offlineMessage(server))
    return failed('other', error.message)
}

function ended(status: HoldStatus, server: Server, mapName: string): FlowOutcome {
    if (status.state === 'expired') return failed('expired', FLOW_MESSAGES.expired)
    if (status.reason === 'taken') return failed('taken', HOLD_MESSAGES.taken)
    if (status.reason === 'offline') return failed('offline', offlineMessage(server))
    if (status.reason === 'unknown_map') return failed('unknown_map', `That server can't load ${displayMapName(mapName)}. Pick another one.`)
    return failed('other', FLOW_MESSAGES.failed)
}

const CANCELLED: FlowOutcome = { status: 'cancelled' }

async function waitUntilReady(deps: FlowDeps, hold: string, server: Server, mapName: string, signal: AbortSignal): Promise<FlowOutcome | null> {
    const started = deps.now()
    while (deps.now() - started < HOLD_WAIT_MS) {
        await deps.sleep(HOLD_POLL_MS, signal)
        if (signal.aborted) return CANCELLED
        let status: HoldStatus
        try {
            status = await deps.readHold(hold, signal)
        } catch (error) {
            if (signal.aborted) return CANCELLED
            if (error instanceof SyncMeError) return refused(error, server)
            continue
        }
        if (signal.aborted) return CANCELLED
        if (status.state === 'ready') return null
        if (status.state !== 'switching') return ended(status, server, mapName)
    }
    return failed('timeout', FLOW_MESSAGES.timeout)
}

async function partnerToLink(deps: FlowDeps, id: string | null, signal: AbortSignal): Promise<string | null> {
    if (id === null || !deps.partnerStays) return id
    return await deps.partnerStays(id, signal) ? id : null
}

export async function runPlayTogether(
    deps: FlowDeps,
    { server, target }: { server: Server; target: FlowTarget },
    onStep: (done: number) => void,
    signal: AbortSignal,
): Promise<FlowOutcome> {
    let start: HoldStart
    try {
        start = await deps.createHold({ serverId: server.id, mapName: target.mapName }, signal)
    } catch (error) {
        return signal.aborted ? CANCELLED : refused(error, server)
    }
    if (signal.aborted) return CANCELLED
    onStep(1)

    if (start.state !== 'ready') {
        const stopped = await waitUntilReady(deps, start.hold, server, target.mapName, signal)
        if (stopped) return stopped
    }
    onStep(2)

    const partner = await partnerToLink(deps, target.id, signal)
    if (signal.aborted) return CANCELLED
    const partnerLeft = target.id !== null && partner === null
    if (partnerLeft && serverSyncGroup(server) !== null) return failed('partner_left', FLOW_MESSAGES.noneLeft)

    let result: JoinResult
    try {
        result = await deps.launch(server, {
            syncHold: start.hold,
            ...(partner !== null && { syncJoin: syncJoinValue(partner, deps.nonce()) }),
        })
    } catch (error) {
        return failed('other', error instanceof Error ? error.message : FLOW_MESSAGES.failed)
    }
    if (result.status === 'busy') return failed('other', FLOW_MESSAGES.busy)
    onStep(3)
    return { status: 'started' }
}

export const REGION_TRIES = 3

const RETRY_KINDS: readonly FlowErrorKind[] = ['taken', 'offline', 'unknown_map', 'timeout', 'partner_left']

export interface RegionOutcome {
    outcome: FlowOutcome
    failed: ReadonlySet<string>
}

export async function runInRegion(
    next: (failed: ReadonlySet<string>) => Server | null,
    attempt: (server: Server, tryNumber: number) => Promise<FlowOutcome>,
    signal: AbortSignal,
): Promise<RegionOutcome> {
    const failedHere = new Set<string>()
    let outcome: FlowOutcome = failed('other', FLOW_MESSAGES.noneLeft)
    for (let tryNumber = 1; tryNumber <= REGION_TRIES; tryNumber++) {
        const server = next(failedHere)
        if (!server) break
        outcome = await attempt(server, tryNumber)
        if (signal.aborted) return { outcome: CANCELLED, failed: failedHere }
        if (outcome.status !== 'failed' || !RETRY_KINDS.includes(outcome.error.kind)) break
        failedHere.add(server.id)
    }
    return { outcome, failed: failedHere }
}

export type LinkOutcome = 'linked' | 'timeout' | 'cancelled'

export interface LinkDeps {
    readServers: () => Promise<Server[]>
    sleep: (ms: number, signal: AbortSignal) => Promise<void>
    now: () => number
}

export async function watchLink(deps: LinkDeps, isLinked: (servers: Server[]) => boolean, signal: AbortSignal): Promise<LinkOutcome> {
    const started = deps.now()
    while (deps.now() - started + LINK_POLL_MS <= LINK_WAIT_MS) {
        await deps.sleep(LINK_POLL_MS, signal)
        if (signal.aborted) return 'cancelled'
        let servers: Server[]
        try {
            servers = await deps.readServers()
        } catch {
            if (signal.aborted) return 'cancelled'
            continue
        }
        if (signal.aborted) return 'cancelled'
        if (isLinked(servers)) return 'linked'
    }
    return 'timeout'
}
