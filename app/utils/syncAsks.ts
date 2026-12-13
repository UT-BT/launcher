import { apiRequest } from '@/app/utils/api'
import { PLAYER_ID, SYNC_ME_MESSAGES, SyncMeError, syncMeErrorFor } from '@/app/utils/syncMe'

export type AskState = 'waiting' | 'accepted' | 'declined' | 'expired'

export interface AskStart {
    ask: string
    state: Exclude<AskState, 'expired'>
}

export const ASK_ID = /^[0-9a-f]{16}$/

export const ASK_MESSAGES = {
    offline: "That player isn't on a server right now.",
    unreadable: "That answer couldn't be read. Try again in a minute.",
} as const

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v)

const START_STATES: readonly AskStart['state'][] = ['waiting', 'accepted', 'declined']
const ASK_STATES: readonly AskState[] = [...START_STATES, 'expired']

async function askBody(res: Response): Promise<unknown> {
    let body: unknown
    try {
        body = await res.json()
    } catch {
        body = undefined
    }
    if (res.ok) return body
    if (res.status === 404) throw new SyncMeError(404, ASK_MESSAGES.offline)
    throw syncMeErrorFor(res.status, body)
}

function askPath(ask: string): string {
    if (!ASK_ID.test(ask)) throw new SyncMeError(400, ASK_MESSAGES.unreadable)
    return `/sync/me/asks/${ask}`
}

export async function createAsk(accessToken: string, target: string): Promise<AskStart> {
    if (!PLAYER_ID.test(target)) throw new SyncMeError(400, SYNC_ME_MESSAGES.invalid)
    const res = await apiRequest('/sync/me/asks', { token: accessToken, method: 'POST', body: { target } })
    const body = await askBody(res)
    const state = isRecord(body) ? START_STATES.find(known => known === body.state) : undefined
    if (!isRecord(body) || typeof body.ask !== 'string' || !ASK_ID.test(body.ask) || !state) {
        throw new SyncMeError(res.status, ASK_MESSAGES.unreadable)
    }
    return { ask: body.ask, state }
}

export async function readAsk(accessToken: string, ask: string, signal?: AbortSignal): Promise<AskState> {
    const res = await apiRequest(askPath(ask), { token: accessToken, signal })
    const body = await askBody(res)
    const state = isRecord(body) ? ASK_STATES.find(known => known === body.state) : undefined
    if (!state) throw new SyncMeError(res.status, ASK_MESSAGES.unreadable)
    return state
}

export async function cancelAsk(accessToken: string, ask: string): Promise<void> {
    const res = await apiRequest(askPath(ask), { token: accessToken, method: 'DELETE' })
    if (!res.ok) await askBody(res)
}
