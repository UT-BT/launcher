import { apiRequest } from '@/app/utils/api'

export type SyncMode = 1 | 2 | 3 | 4

export interface SyncPlaying {
    server_id: string
    map_name: string
    spectator: boolean
}

export interface SyncPerson {
    id: string
    name: string
}

export interface SyncFriend extends SyncPerson {
    playing: SyncPlaying | null
    online: boolean
}

export interface SyncRequests {
    received: SyncPerson[]
    sent: SyncPerson[]
}

export type PlayAnswer = 'play' | 'ask'

export interface SyncJoinable {
    id: string
    answer: PlayAnswer
}

export interface SyncMe {
    mode: SyncMode
    max_list: number | null
    friends: SyncFriend[]
    requests: SyncRequests
    blocked: SyncPerson[]
    joinable: SyncJoinable[]
}

export const SYNC_MODE_ASK: SyncMode = 2
export const SYNC_MODE_OFF: SyncMode = 4

export const SYNC_PRIVACY = 'Sync Privacy'

export const PLAYER_ID = /^[1-9]\d{0,19}$/

const MAX_NAME_LENGTH = 64
const MAX_MAP_LENGTH = 64
const MAX_SERVER_ID_LENGTH = 64
const MAX_ROWS = 1000
const MAX_MESSAGE_LENGTH = 200

export const SYNC_ME_MESSAGES = {
    invalid: "That change isn't valid.",
    signedOut: 'Sign in again to manage your friends.',
    unknown: "That player wasn't found.",
    full: 'Your friends list or theirs is full.',
    busy: 'Too many changes at once. Try again in a minute.',
    unavailable: "Friends can't be changed right now. Try again in a minute.",
    unreachable: "Friends can't be reached right now. Try again in a minute.",
    unreadable: "Friends couldn't be read. Try again in a minute.",
} as const

const STATUS_MESSAGES: Partial<Record<number, string>> = {
    400: SYNC_ME_MESSAGES.invalid,
    404: SYNC_ME_MESSAGES.unknown,
    409: SYNC_ME_MESSAGES.full,
    429: SYNC_ME_MESSAGES.busy,
    503: SYNC_ME_MESSAGES.unavailable,
}

export class SyncMeError extends Error {
    status: number

    constructor(status: number, message: string) {
        super(message)
        this.name = 'SyncMeError'
        this.status = status
    }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v)

function bodyMessage(body: unknown): string | null {
    if (!isRecord(body) || typeof body.message !== 'string') return null
    const message = body.message.trim()
    if (message.length === 0) return null
    return message.length > MAX_MESSAGE_LENGTH ? `${message.slice(0, MAX_MESSAGE_LENGTH - 1)}…` : message
}

export function syncMeErrorFor(status: number, body: unknown): SyncMeError {
    if (status === 401) return new SyncMeError(status, SYNC_ME_MESSAGES.signedOut)
    return new SyncMeError(status, bodyMessage(body) ?? STATUS_MESSAGES[status] ?? `Request failed (${status})`)
}

export function syncMeErrorMessage(error: unknown): string {
    if (error instanceof SyncMeError) return error.message
    return SYNC_ME_MESSAGES.unreachable
}

function playerId(v: unknown): string | null {
    const id = typeof v === 'number' && Number.isSafeInteger(v) ? String(v) : v
    return typeof id === 'string' && PLAYER_ID.test(id) ? id : null
}

function boundedText(v: unknown, max: number): string | null {
    if (typeof v !== 'string') return null
    const text = v.trim()
    if (text.length === 0) return null
    return text.slice(0, max)
}

function person(raw: unknown): SyncPerson | null {
    if (!isRecord(raw)) return null
    const id = playerId(raw.id)
    if (!id) return null
    return { id, name: boundedText(raw.name, MAX_NAME_LENGTH) ?? id }
}

function playing(raw: unknown): SyncPlaying | null {
    if (!isRecord(raw)) return null
    const serverId = boundedText(typeof raw.server_id === 'number' ? String(raw.server_id) : raw.server_id, MAX_SERVER_ID_LENGTH)
    const mapName = boundedText(raw.map_name, MAX_MAP_LENGTH)
    if (!serverId || !mapName) return null
    return { server_id: serverId, map_name: mapName, spectator: raw.spectator === true }
}

function friend(raw: unknown): SyncFriend | null {
    const base = person(raw)
    if (!base || !isRecord(raw)) return null
    return { ...base, playing: playing(raw.playing), online: raw.online === true }
}

function joinable(raw: unknown): SyncJoinable | null {
    if (!isRecord(raw)) return null
    const id = playerId(raw.id)
    if (!id || (raw.answer !== 'play' && raw.answer !== 'ask')) return null
    return { id, answer: raw.answer }
}

function list<T extends { id: string }>(raw: unknown, read: (row: unknown) => T | null): T[] {
    if (!Array.isArray(raw)) return []
    const seen = new Set<string>()
    const rows: T[] = []
    for (const row of raw.slice(0, MAX_ROWS)) {
        const parsed = read(row)
        if (!parsed) continue
        if (seen.has(parsed.id)) continue
        seen.add(parsed.id)
        rows.push(parsed)
    }
    return rows
}

function requests(raw: unknown): SyncRequests {
    if (!isRecord(raw)) return { received: [], sent: [] }
    return { received: list(raw.received, person), sent: list(raw.sent, person) }
}

function mode(v: unknown): SyncMode {
    return v === 1 || v === 2 || v === 3 || v === 4 ? v : SYNC_MODE_ASK
}

export function parseSyncMe(body: unknown): SyncMe | null {
    if (!isRecord(body)) return null
    const maxList = typeof body.max_list === 'number' && Number.isSafeInteger(body.max_list) && body.max_list > 0
        ? body.max_list
        : null
    return {
        mode: mode(body.mode),
        max_list: maxList,
        friends: list(body.friends, friend),
        requests: requests(body.requests),
        blocked: list(body.blocked, person),
        joinable: list(body.joinable, joinable),
    }
}

async function syncMeBody(res: Response): Promise<SyncMe> {
    let body: unknown
    try {
        body = await res.json()
    } catch {
        body = undefined
    }
    if (!res.ok) throw syncMeErrorFor(res.status, body)
    const parsed = parseSyncMe(body)
    if (!parsed) throw new SyncMeError(res.status, SYNC_ME_MESSAGES.unreadable)
    return parsed
}

function targetPath(list: 'friends' | 'blocks', id: string): string {
    if (!PLAYER_ID.test(id)) throw new SyncMeError(400, SYNC_ME_MESSAGES.invalid)
    return `/sync/me/${list}/${id}`
}

export async function fetchSyncMe(accessToken: string, signal?: AbortSignal): Promise<SyncMe> {
    return syncMeBody(await apiRequest('/sync/me', { token: accessToken, signal }))
}

export async function saveSyncMode(accessToken: string, next: SyncMode): Promise<SyncMe> {
    return syncMeBody(await apiRequest('/sync/me/mode', { token: accessToken, method: 'PUT', body: { mode: next } }))
}

export async function addFriend(accessToken: string, id: string): Promise<SyncMe> {
    return syncMeBody(await apiRequest(targetPath('friends', id), { token: accessToken, method: 'PUT' }))
}

export async function removeFriend(accessToken: string, id: string): Promise<SyncMe> {
    return syncMeBody(await apiRequest(targetPath('friends', id), { token: accessToken, method: 'DELETE' }))
}

export async function blockPlayer(accessToken: string, id: string): Promise<SyncMe> {
    return syncMeBody(await apiRequest(targetPath('blocks', id), { token: accessToken, method: 'PUT' }))
}

export async function unblockPlayer(accessToken: string, id: string): Promise<SyncMe> {
    return syncMeBody(await apiRequest(targetPath('blocks', id), { token: accessToken, method: 'DELETE' }))
}

async function sendPresence(accessToken: string, method: 'PUT' | 'DELETE', signal?: AbortSignal, keepalive?: boolean): Promise<boolean> {
    try {
        const res = await apiRequest('/sync/me/online', { token: accessToken, method, signal, keepalive })
        return res.ok
    } catch {
        return false
    }
}

export function markOnline(accessToken: string, signal?: AbortSignal): Promise<boolean> {
    return sendPresence(accessToken, 'PUT', signal)
}

export function markOffline(accessToken: string): Promise<boolean> {
    return sendPresence(accessToken, 'DELETE', undefined, true)
}
