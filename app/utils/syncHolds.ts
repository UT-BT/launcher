import { apiRequest } from '@/app/utils/api'
import { SyncMeError, syncMeErrorFor } from '@/app/utils/syncMe'

export type HoldState = 'switching' | 'ready' | 'failed' | 'expired'
export type HoldReason = 'taken' | 'offline' | 'unknown_map' | null

export interface HoldStart {
    hold: string
    state: 'switching' | 'ready'
}

export interface HoldStatus {
    state: HoldState
    reason: HoldReason
}

export const HOLD_ID = /^[0-9a-f]{16}$/

export const HOLD_MESSAGES = {
    taken: 'That server was just taken. Pick another one.',
    offline: "That server isn't available right now.",
    unreadable: "That server's answer couldn't be read. Try again in a minute.",
} as const

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v)

const HOLD_STATES: readonly HoldState[] = ['switching', 'ready', 'failed', 'expired']
const HOLD_REASONS: readonly HoldReason[] = ['taken', 'offline', 'unknown_map']

async function holdBody(res: Response): Promise<unknown> {
    let body: unknown
    try {
        body = await res.json()
    } catch {
        body = undefined
    }
    if (res.ok) return body
    if (res.status === 409) throw new SyncMeError(409, HOLD_MESSAGES.taken)
    if (res.status === 404) throw new SyncMeError(404, HOLD_MESSAGES.offline)
    throw syncMeErrorFor(res.status, body)
}

export async function createHold(
    accessToken: string,
    target: { serverId: string; mapName: string },
    signal?: AbortSignal,
): Promise<HoldStart> {
    const res = await apiRequest('/sync/me/holds', {
        token: accessToken,
        method: 'POST',
        body: { server_id: target.serverId, map_name: target.mapName },
        signal,
    })
    const body = await holdBody(res)
    if (!isRecord(body) || typeof body.hold !== 'string' || !HOLD_ID.test(body.hold)) {
        throw new SyncMeError(res.status, HOLD_MESSAGES.unreadable)
    }
    if (body.state !== 'switching' && body.state !== 'ready') throw new SyncMeError(res.status, HOLD_MESSAGES.unreadable)
    return { hold: body.hold, state: body.state }
}

export async function readHold(accessToken: string, hold: string, signal?: AbortSignal): Promise<HoldStatus> {
    if (!HOLD_ID.test(hold)) throw new SyncMeError(400, HOLD_MESSAGES.unreadable)
    const res = await apiRequest(`/sync/me/holds/${hold}`, { token: accessToken, signal })
    const body = await holdBody(res)
    const state = isRecord(body) ? HOLD_STATES.find(known => known === body.state) : undefined
    if (!isRecord(body) || !state) throw new SyncMeError(res.status, HOLD_MESSAGES.unreadable)
    return { state, reason: HOLD_REASONS.find(known => known === body.reason) ?? null }
}
