import type { AuthConfig } from '@/lib/main/config'
import { IS_WEB } from '@/app/platform/target'
import { getImpersonatedUserId, IMPERSONATION_HEADER } from '@/app/utils/devImpersonation'
import { MAP_UPLOAD_ERROR_CODES, type Draft, type DraftAcknowledgements, type DraftDeleted, type DraftSummary, type DraftUploadResult, type MapUploadErrorCode, type PublishStarted, type VersionMode } from '@/app/utils/mapUploadTypes'
import type { DriftRow, Publish, PublishSummary } from '@/app/utils/mapUploadTypes'

export const GATEWAY_BASE_URL = (import.meta.env.VITE_GATEWAY_BASE_URL || 'https://gateway.utbt.net').replace(/\/$/, '')

const AVATAR_CDN_SIZES = [16, 32, 64, 128, 256, 512, 1024] as const

export function avatarSizeFor(displayPx: number): number {
    const wanted = displayPx * 2
    return AVATAR_CDN_SIZES.find(size => size >= wanted) ?? AVATAR_CDN_SIZES[AVATAR_CDN_SIZES.length - 1]
}

export function getAvatarUrl(userId: string | number, size?: number): string {
    const url = `${GATEWAY_BASE_URL}/users/${userId}/avatar`
    return size ? `${url}?size=${size}` : url
}

export interface UserTitle {
    id: string
    name: string
    color: string // "r,g,b"
    color_r: number
    color_g: number
    color_b: number
    rarity: 1 | 2 | 3 | 4 | 5
}

export interface AssignedTitleV2 {
    id: number
    user_id: string
    assigned_at: string
    selected: boolean
    alias: string
    title_id: string
    name: string
    rarity: number
    color_r: number
    color_g: number
    color_b: number
}

export interface LauncherActivity {
    id: number
    user_id: string
    launcher_version: string
    os_platform: string
    os_release: string
    os_arch: string
    created_at: string
}

export type TeamTagPosition = 'prefix' | 'suffix'
export type TeamTagStyle = 'plain' | 'numbered' | 'number_only'

export interface UserTeamSummary {
    id: string
    name: string
    tag: string | null
    tag_position: TeamTagPosition | null
    tag_style: TeamTagStyle | null
    tag_spaced: boolean
    tag_number: number | null
    tag_hidden: boolean
    tagged_alias: string | null
}

export interface UserProfile extends AuthConfig {
    active_title?: UserTitle | null
    alias?: string | null
    id?: string | null
    utbt_role?: number
    latest_activity?: LauncherActivity | null
    team?: UserTeamSummary | null
    last_desktop_seen_at?: string | null
}

export interface Map {
    name: string
    added: string
    difficulty: number
    active: boolean
    tags?: string
    author: string | number
    author_str?: string
    author_ref?: string
    url?: string
    world_record?: number
    champion_medal?: number
    gold_medal?: number
    silver_medal?: number
    bronze_medal?: number
    required_players: number
    has_screenshot?: boolean
    screenshot_updated?: string | null
}

export interface MapMetadata {
    name: string
    added: string
    difficulty: number
    active?: boolean
    tags?: string
    author?: string | number
    author_str?: string
    author_ref?: string
    url?: string
    world_record?: number
    champion_medal?: number
    gold_medal?: number
    silver_medal?: number
    bronze_medal?: number
    required_players: number
    preceded_by?: string | null
    superseded_by?: string | null
    changelog?: string | null
    has_screenshot?: boolean
    screenshot_updated?: string | null
}

export interface BestCap {
    map: string
    cap_id?: string | null
    cap_time_seconds: number
    cap_type: number
    verified: boolean
}

export interface MedalHuntOpportunity {
    mapName: string
    difficulty: number
    currentTime: number
    targetTime: number
    targetMedal: 'Bronze Medal' | 'Silver Medal' | 'Gold Medal' | 'Champion Medal' | 'World Record'
    improvement: number
    improvementPct: number
    worldRecordAdded: string | null
}

export interface MapListParams {
    limit?: number
    offset?: number
    name?: string
    author?: string
    authorRef?: string | number
    tag?: string
    difficulty?: number
    difficultyMin?: number
    difficultyMax?: number
    addedSince?: string
    addedUntil?: string
    active?: boolean
    sort?: 'newest' | 'name' | 'added' | 'difficulty'
    order?: 'asc' | 'desc'
    randomize?: boolean
    exclude?: string[]
    columns?: string[]
}

export type MapCountParams = Omit<MapListParams, 'limit' | 'offset' | 'sort' | 'order' | 'columns' | 'randomize' | 'exclude'>

export interface ActiveTitle {
    name: string
    rarity: 1 | 2 | 3 | 4 | 5
    color_r: number
    color_g: number
    color_b: number
}

export interface RawActiveTitle {
    name: string
    rarity: number
    color_r: number
    color_g: number
    color_b: number
}

export function toActiveTitle(t?: RawActiveTitle | null): ActiveTitle | null {
    if (!t) return null
    const rarity = Math.min(5, Math.max(1, Math.round(t.rarity))) as 1 | 2 | 3 | 4 | 5
    return { name: t.name, rarity, color_r: t.color_r, color_g: t.color_g, color_b: t.color_b }
}

export interface MapReview {
    id: number
    map_name: string
    user: string | number
    alias?: string
    active_title?: ActiveTitle | null
    aesthetics: number
    learning: number
    luck: number
    difficulty: number
    overall: number
}

export interface RecordTeamMember {
    user: string
    alias: string
    cap_id: string
    cap_time_seconds: number
    verified: boolean
    active_title: ActiveTitle | null
}

export interface Record {
    cap_id: string
    user_id: string
    map: string
    added: string
    cap_time_seconds: number
    alias: string
    color_r?: number
    color_g?: number
    color_b?: number
    active_title?: ActiveTitle | null
    difficulty?: number
    members?: RecordTeamMember[] | null
}

export interface Playtime {
    id: number
    user: number
    map: string
    server: string
    time_played_seconds: number
    added: string
    is_spectator: boolean
    alias?: string
    active_title?: ActiveTitle | null
}


export const API_BASE_URL = (
    import.meta.env.VITE_API_BASE_URL
    || (import.meta.env.DEV ? 'http://localhost' : 'https://api.utbt.net')
).replace(/\/$/, '')

export function bearerHeaders(token?: string): { [key: string]: string } {
    const headers: { [key: string]: string } = token ? { Authorization: `Bearer ${token}` } : {}
    if (import.meta.env.DEV) {
        const impersonate = getImpersonatedUserId()
        if (impersonate) headers[IMPERSONATION_HEADER] = impersonate
    }
    return headers
}

const DEFAULT_TIMEOUT_MS = 20_000

export interface ApiRequestOptions {
    token?: string
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
    body?: unknown
    headers?: { [key: string]: string }
    signal?: AbortSignal
    timeoutMs?: number
    keepalive?: boolean
}

export async function apiRequest(path: string, opts: ApiRequestOptions = {}): Promise<Response> {
    const { token, method = 'GET', body, headers = {}, signal, timeoutMs = DEFAULT_TIMEOUT_MS, keepalive } = opts
    const controller = new AbortController()
    const onAbort = () => controller.abort(signal?.reason)
    if (signal) {
        if (signal.aborted) controller.abort(signal.reason)
        else signal.addEventListener('abort', onAbort, { once: true })
    }
    const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs)
    try {
        const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`
        return await fetch(url, {
            method,
            signal: controller.signal,
            keepalive,
            headers: {
                ...bearerHeaders(token),
                ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
                ...headers,
            },
            body: body !== undefined ? JSON.stringify(body) : undefined,
        })
    } finally {
        clearTimeout(timer)
        if (signal) signal.removeEventListener('abort', onAbort)
    }
}

export class ApiError extends Error {
    status: number
    reason?: string
    serverMessage?: string
    constructor(status: number, message: string | undefined, fallback: string, reason?: string) {
        super(message || fallback)
        this.name = 'ApiError'
        this.status = status
        this.reason = reason
        this.serverMessage = message || undefined
    }
}

export function apiErrorFromBody(status: number, body: unknown): ApiError {
    const fields = body && typeof body === 'object' ? (body as { error?: string; reason?: string; code?: string }) : undefined
    const message = fields?.error || fields?.reason || undefined
    const reason = fields?.code || undefined
    return new ApiError(status, message, `Request failed (${status})`, reason)
}

async function apiErrorFor(res: Response): Promise<ApiError> {
    let body: unknown
    try {
        body = await res.json()
    } catch {
        body = undefined
    }
    return apiErrorFromBody(res.status, body)
}

export interface UploadProgress {
    loaded: number
    total: number
}

export interface ApiUploadOptions {
    token?: string
    method?: 'POST' | 'PUT'
    signal?: AbortSignal
    timeoutMs?: number
    onProgress?: (progress: UploadProgress) => void
}

function parseJsonOrUndefined(text: string): unknown {
    try {
        return JSON.parse(text)
    } catch {
        return undefined
    }
}

function uploadCancelled(): DOMException {
    return new DOMException('The upload was cancelled.', 'AbortError')
}

export function apiUpload<T>(path: string, body: FormData, opts: ApiUploadOptions = {}): Promise<T> {
    const { token, method = 'POST', signal, timeoutMs = 0, onProgress } = opts
    return new Promise<T>((resolve, reject) => {
        if (signal?.aborted) {
            reject(uploadCancelled())
            return
        }
        const xhr = new XMLHttpRequest()
        const onAbort = () => xhr.abort()
        const settle = (finish: () => void) => {
            signal?.removeEventListener('abort', onAbort)
            finish()
        }
        let reported = -1

        xhr.upload.onprogress = (event) => {
            if (!onProgress || event.loaded <= reported) return
            reported = event.loaded
            onProgress({ loaded: event.loaded, total: event.lengthComputable ? event.total : 0 })
        }
        xhr.onload = () => settle(() => {
            const json = parseJsonOrUndefined(xhr.responseText) as { success?: boolean; data?: unknown } | undefined
            if (xhr.status < 200 || xhr.status >= 300) {
                reject(apiErrorFromBody(xhr.status, json))
            } else if (json && json.success && json.data !== null && json.data !== undefined) {
                resolve(json.data as T)
            } else {
                reject(new Error('Invalid response format from server'))
            }
        })
        xhr.onerror = () => settle(() => reject(new Error('The upload could not reach the server. Check your connection and try again.')))
        xhr.onabort = () => settle(() => reject(uploadCancelled()))
        xhr.ontimeout = () => settle(() => reject(new DOMException('The upload timed out.', 'TimeoutError')))

        xhr.open(method, path.startsWith('http') ? path : `${API_BASE_URL}${path}`)
        xhr.timeout = timeoutMs
        for (const [name, value] of Object.entries(bearerHeaders(token))) xhr.setRequestHeader(name, value)
        signal?.addEventListener('abort', onAbort, { once: true })
        xhr.send(body)
    })
}

export function asNum(v: unknown, fallback = 0): number {
    const n = Number(v)
    return v === null || v === undefined || v === '' || Number.isNaN(n) ? fallback : n
}

function asNumOrNull(v: unknown): number | null {
    return v === null || v === undefined || v === '' ? null : asNum(v)
}

export function asArray<T>(v: unknown): T[] {
    return Array.isArray(v) ? (v as T[]) : []
}

export function asNonEmptyObj<T extends object>(v: unknown): T | null {
    return v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0 ? (v as T) : null
}

export function asStr(v: unknown, fallback = ''): string {
    return typeof v === 'string' ? v : fallback
}

export function asStringArray(v: unknown): string[] {
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

export async function apiGet<T>(path: string, opts: ApiRequestOptions = {}): Promise<T> {
    const res = await apiRequest(path, opts)
    if (!res.ok) {
        throw await apiErrorFor(res)
    }
    const json = await res.json()
    if (json && json.success && json.data !== null && json.data !== undefined) {
        return json.data as T
    }
    throw new Error('Invalid response format from server')
}

export async function apiGetOr<T>(path: string, fallback: T, opts: ApiRequestOptions = {}): Promise<T> {
    const res = await apiRequest(path, opts)
    if (!res.ok) {
        throw await apiErrorFor(res)
    }
    const json = await res.json()
    if (json && json.success) {
        return json.data === null || json.data === undefined ? fallback : (json.data as T)
    }
    throw new Error('Invalid response format from server')
}

export async function apiGetList<T>(path: string, opts: ApiRequestOptions = {}): Promise<T[]> {
    const res = await apiRequest(path, opts)
    if (!res.ok) {
        throw await apiErrorFor(res)
    }
    const json = await res.json()
    if (json && json.success) {
        return Array.isArray(json.data) ? (json.data as T[]) : []
    }
    throw new Error('Invalid response format from server')
}

export type BadgeSection = 'maps' | 'world_records' | 'events' | 'news'

export type SeenMarkers = { [K in BadgeSection]: string | null }

export interface UserStateBlob {
    [key: string]: unknown
}

export interface UserStateDoc {
    state: UserStateBlob
    seen: SeenMarkers
    updated_at: string | null
}

export interface NavBadges {
    sections: { [K in BadgeSection]: { count: number | null } }
    seen: SeenMarkers
    as_of?: string
}

export async function fetchUserState(token: string): Promise<UserStateDoc> {
    return apiGet<UserStateDoc>('/user_state/', { token })
}

export async function mergeUserState(token: string, state: UserStateBlob, keepalive = false): Promise<UserStateDoc> {
    return apiGet<UserStateDoc>('/user_state/', { token, method: 'PUT', body: { state }, keepalive })
}

export async function markSectionSeen(token: string, section: BadgeSection, seenAtIso?: string): Promise<SeenMarkers> {
    const data = await apiGet<{ seen: SeenMarkers }>(`/user_state/seen/${section}`, {
        token,
        method: 'PUT',
        body: seenAtIso ? { seen_at: seenAtIso } : {},
    })
    return data.seen
}

export async function fetchNavBadges(token: string): Promise<NavBadges> {
    return apiGet<NavBadges>('/v2/summary/badges', { token })
}

export async function fetchUserProfile(accessToken: string): Promise<UserProfile> {
    return apiGet<UserProfile>('/users/me', { token: accessToken })
}

export async function downloadDemo(capId: string): Promise<ArrayBuffer> {
    const response = await fetch(`${API_BASE_URL}/demos/${encodeURIComponent(capId)}`)
    if (!response.ok) {
        throw new Error(`Demo download failed: ${response.statusText} (${response.status})`)
    }
    return await response.arrayBuffer()
}

export const MAP_DOWNLOAD_URL = 'https://api.utmapdownload.com/download'

export async function downloadMapZip(mapName: string, timeoutMs = 30_000): Promise<ArrayBuffer> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
        const url = `${MAP_DOWNLOAD_URL}?mapName=${encodeURIComponent(mapName)}`
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) {
            throw new Error(`http-${response.status}`)
        }
        return await response.arrayBuffer()
    } finally {
        clearTimeout(timer)
    }
}

export async function uploadDemo(file: Blob, filename: string, accessToken: string): Promise<{ success: boolean; message?: string; reason?: string }> {
    const formData = new FormData()
    formData.append('file', file, filename)

    const response = await fetch(`${API_BASE_URL}/demos/upload`, {
        method: 'POST',
        headers: bearerHeaders(accessToken),
        body: formData
    })

    if (!response.ok) {
        throw await apiErrorFor(response)
    }

    return await response.json()
}

export interface AuditEntry {
    id: string
    action: string
    actor_id: string | null
    actor_alias: string | null
    actor_role: number
    actor_title: AdminActiveTitle | null
    target_type: string
    target_id: string | null
    target_alias: string | null
    summary: string
    details: unknown
    reason: string | null
    ip: string | null
    created_at: string | null
    reverts: string | null
    reverted: boolean
    can_rollback: boolean
}

export interface AdminOverview {
    stats: {
        active_bans: number
        warns_24h: number
        staff_actions_24h: number
        total_users: number
        total_caps: number
        disallowed_caps: number
        total_maps: number
        active_maps: number
        inactive_maps: number
        total_titles: number
    }
}

export interface AdminActiveTitle {
    id: string
    name: string
    color: string
    color_r: number
    color_g: number
    color_b: number
    rarity: number
}

export interface AdminUserRow {
    id: string
    alias: string | null
    utbt_role: number
    registered_at: string | null
    active_title: AdminActiveTitle | null
    banned: boolean
    ban_reason: string | null
    ban_expires: string | null
    warn_count: number
    ban_count: number
}

export type BanCategory = 'cheating' | 'other'

export interface AdminUserDetail {
    id: string
    alias: string | null
    utbt_role: number
    registered_at: string | null
    flag: string | null
    twitch_url: string | null
    cap_count: number
    active_bans: { id: string; reason: string; start: string | null; end: string | null; category?: BanCategory }[]
    warns: { id: string; reason: string; warned_at: string | null }[]
    titles: { title_id: string; name: string; rarity: number; color: string; color_r: number; color_g: number; color_b: number; selected: boolean }[]
    ip_history: { value: string; count: number; last_seen: string | null }[]
    hwid_history: { value: string; count: number; last_seen: string | null }[]
}

export type AdminUserSort = 'name' | 'id' | 'role' | 'status' | 'warnings' | 'bans'

export interface AdminTitleSummary {
    id: string
    name: string
    rarity: number
    color: string
    color_r: number
    color_g: number
    color_b: number
    holders: number
}

export type AdminCapStatus = 'pending' | 'verified' | 'disallowed' | 'all'

export interface AdminCapRow {
    id: string
    user: string
    alias: string | null
    active_title: AdminActiveTitle | null
    map: string
    cap_time_seconds: number | null
    verified: boolean
    disallowed: boolean
    has_demo: boolean
    added: string | null
    ip: string | null
    hwid: string | null
    btpog_id: string | null
}

export type AdminCapSort = 'player' | 'map' | 'time' | 'status' | 'added'

export interface AdminCapsParams {
    status?: AdminCapStatus
    search?: string
    mapFuzzy?: string
    capId?: string
    sort?: AdminCapSort
    order?: 'asc' | 'desc'
    limit?: number
    offset?: number
}

export interface AuditParams {
    actor?: string
    action?: string
    targetType?: string
    actors?: 'staff' | 'players' | 'all'
    search?: string
    limit?: number
    offset?: number
}

export interface DemoVerifyResult {
    success: boolean
    message?: string
    reason?: string
    debug?: { cap_id: string; steps: string[] }
}

function capsQuery(params: AdminCapsParams): string {
    const qs = new URLSearchParams()
    if (params.status && params.status !== 'all') qs.set('status', params.status)
    if (params.search) qs.set('search', params.search)
    if (params.mapFuzzy) qs.set('map_fuzzy', params.mapFuzzy)
    if (params.capId) qs.set('cap_id', params.capId)
    if (params.sort) qs.set('sort', params.sort)
    if (params.order) qs.set('order', params.order)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    return qs.toString()
}

function auditQuery(params: AuditParams): string {
    const qs = new URLSearchParams()
    if (params.actor) qs.set('actor', params.actor)
    if (params.action) qs.set('action', params.action)
    if (params.targetType) qs.set('target_type', params.targetType)
    if (params.actors) qs.set('actors', params.actors)
    if (params.search) qs.set('search', params.search)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    return qs.toString()
}

export async function fetchAdminOverview(token: string, signal?: AbortSignal): Promise<AdminOverview> {
    return apiGet<AdminOverview>('/admin/overview', { token, signal })
}

export type ActivityWindow = '24h' | '1w' | '1m' | '1y'

export interface AdminActivityPoint {
    t: string | null
    partial: boolean
    caps: number
    players: number
    playtime_hours: number
    new_maps: number
    new_users: number
    achievements: number
    web_sessions: number
    desktop_sessions: number
}

export interface AdminActivity {
    window: string
    bucket: string
    start: string | null
    end: string | null
    requestedStart: string | null
    requestedEnd: string | null
    partialFrom: string | null
    dayResolutionSeries: string[]
    unavailableSeries: string[]
    points: AdminActivityPoint[]
}

export interface AdminActivityRange {
    start: string
    end: string
}

function toActivityPoint(raw: unknown): AdminActivityPoint {
    const row = (raw ?? {}) as { [key: string]: unknown }
    return {
        t: typeof row.t === 'string' ? row.t : null,
        partial: row.partial === true,
        caps: asNum(row.caps),
        players: asNum(row.players),
        playtime_hours: asNum(row.playtime_hours),
        new_maps: asNum(row.new_maps),
        new_users: asNum(row.new_users),
        achievements: asNum(row.achievements),
        web_sessions: asNum(row.web_sessions),
        desktop_sessions: asNum(row.desktop_sessions),
    }
}

function toNullableIso(value: unknown): string | null {
    return typeof value === 'string' && value ? value : null
}

export async function fetchAdminActivity(token: string, range: AdminActivityRange, signal?: AbortSignal): Promise<AdminActivity> {
    const query = new URLSearchParams({ start: range.start, end: range.end })
    const raw = await apiGet<{ [key: string]: unknown }>(`/admin/overview/activity?${query.toString()}`, { token, signal })
    return {
        window: asStr(raw.window, 'custom'),
        bucket: asStr(raw.bucket, 'day'),
        start: toNullableIso(raw.start),
        end: toNullableIso(raw.end),
        requestedStart: toNullableIso(raw.requested_start),
        requestedEnd: toNullableIso(raw.requested_end),
        partialFrom: toNullableIso(raw.partial_from),
        dayResolutionSeries: asStringArray(raw.day_resolution_series),
        unavailableSeries: asStringArray(raw.unavailable_series),
        points: asArray<unknown>(raw.points).map(toActivityPoint),
    }
}

export interface AdminUsersParams {
    search?: string
    status?: 'active' | 'banned'
    role?: number
    sort?: AdminUserSort
    order?: 'asc' | 'desc'
    limit?: number
    offset?: number
}

export async function fetchAdminUsers(token: string, params: AdminUsersParams = {}, signal?: AbortSignal): Promise<AdminUserRow[]> {
    const qs = new URLSearchParams()
    if (params.search) qs.set('search', params.search)
    if (params.status) qs.set('status', params.status)
    if (params.role != null) qs.set('role', String(params.role))
    if (params.sort) qs.set('sort', params.sort)
    if (params.order) qs.set('order', params.order)
    qs.set('limit', String(params.limit ?? 50))
    qs.set('offset', String(params.offset ?? 0))
    const data = await apiGet<{ items: AdminUserRow[] }>(`/admin/users?${qs.toString()}`, { token, signal })
    return data.items
}

export async function fetchAdminUsersCount(token: string, params: Pick<AdminUsersParams, 'search' | 'status' | 'role'> = {}, signal?: AbortSignal): Promise<number> {
    const qs = new URLSearchParams()
    if (params.search) qs.set('search', params.search)
    if (params.status) qs.set('status', params.status)
    if (params.role != null) qs.set('role', String(params.role))
    const data = await apiGet<{ count: number }>(`/admin/users/count?${qs.toString()}`, { token, signal })
    return data.count
}

export async function fetchAdminUser(token: string, userId: string, signal?: AbortSignal): Promise<AdminUserDetail> {
    return apiGet<AdminUserDetail>(`/admin/users/${encodeURIComponent(userId)}`, { token, signal })
}

export async function setUserAlias(token: string, userId: string, alias: string): Promise<{ ok: boolean; alias: string }> {
    return apiGet(`/admin/users/${encodeURIComponent(userId)}/alias`, { token, method: 'PATCH', body: { alias } })
}

export async function warnUser(token: string, userId: string, reason: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/users/${encodeURIComponent(userId)}/warn`, { token, method: 'POST', body: { reason } })
}

export interface BanUserInput {
    lengthMinutes: number
    reason: string
    category?: BanCategory
    banUser?: boolean
    banHwid?: boolean
    banIp?: boolean
}

export async function banUser(token: string, userId: string, input: BanUserInput): Promise<{ ok: boolean; targets: string[] }> {
    return apiGet(`/admin/users/${encodeURIComponent(userId)}/ban`, {
        token,
        method: 'POST',
        body: {
            length_minutes: input.lengthMinutes,
            reason: input.reason,
            category: input.category,
            ban_user: input.banUser ?? true,
            ban_hwid: input.banHwid ?? true,
            ban_ip: input.banIp ?? true,
        },
    })
}

export async function updateBanCategory(token: string, banId: string, category: BanCategory): Promise<void> {
    await apiGetOr(`/admin/bans/${encodeURIComponent(banId)}`, null, { token, method: 'PATCH', body: { category } })
}

export async function unbanUser(token: string, userId: string): Promise<{ ok: boolean; lifted: number }> {
    return apiGet(`/admin/users/${encodeURIComponent(userId)}/unban`, { token, method: 'POST' })
}

export async function assignTitleToUser(token: string, userId: string, titleId: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/users/${encodeURIComponent(userId)}/titles/${encodeURIComponent(titleId)}`, { token, method: 'POST' })
}

export async function unassignTitleFromUser(token: string, userId: string, titleId: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/users/${encodeURIComponent(userId)}/titles/${encodeURIComponent(titleId)}`, { token, method: 'DELETE' })
}

export async function fetchAdminTitles(token: string, signal?: AbortSignal): Promise<AdminTitleSummary[]> {
    const data = await apiGet<{ items: AdminTitleSummary[] }>('/admin/titles', { token, signal })
    return data.items
}

export interface TitleHolder {
    id: string
    alias: string | null
}

export async function fetchTitleHolders(token: string, titleId: string, signal?: AbortSignal): Promise<TitleHolder[]> {
    const data = await apiGet<{ items: TitleHolder[] }>(`/admin/titles/${encodeURIComponent(titleId)}/holders`, { token, signal })
    return data.items
}

export async function createTitle(token: string, input: { name: string; r: number; g: number; b: number; rarity: number }): Promise<{ ok: boolean; id: string }> {
    return apiGet('/admin/titles', { token, method: 'POST', body: input })
}

export async function updateTitle(token: string, titleId: string, input: { name?: string; r?: number; g?: number; b?: number; rarity?: number }): Promise<{ ok: boolean }> {
    return apiGet(`/admin/titles/${encodeURIComponent(titleId)}`, { token, method: 'PATCH', body: input })
}

export async function deleteTitle(token: string, titleId: string): Promise<{ ok: boolean; holders_removed: number }> {
    return apiGet(`/admin/titles/${encodeURIComponent(titleId)}`, { token, method: 'DELETE' })
}

export async function fetchAdminCaps(token: string, params: AdminCapsParams = {}, signal?: AbortSignal): Promise<AdminCapRow[]> {
    const data = await apiGet<{ items: AdminCapRow[] }>(`/admin/caps?${capsQuery(params)}`, { token, signal })
    return data.items
}

export async function fetchAdminCapsCount(token: string, params: AdminCapsParams = {}, signal?: AbortSignal): Promise<number> {
    const data = await apiGet<{ count: number }>(`/admin/caps/count?${capsQuery(params)}`, { token, signal })
    return data.count
}

export async function disallowCap(token: string, capId: string, reason?: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/caps/${encodeURIComponent(capId)}/disallow`, { token, method: 'POST', body: { reason } })
}

export async function reallowCap(token: string, capId: string, reason?: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/caps/${encodeURIComponent(capId)}/reallow`, { token, method: 'POST', body: { reason } })
}

export interface BulkCapResult {
    ok: boolean
    changed: number
    skipped: number
    not_found: string[]
}

export async function bulkDisallowCaps(token: string, capIds: string[], reason?: string): Promise<BulkCapResult> {
    return apiGet('/admin/caps/bulk-disallow', { token, method: 'POST', body: { cap_ids: capIds, reason } })
}

export async function bulkReallowCaps(token: string, capIds: string[], reason?: string): Promise<BulkCapResult> {
    return apiGet('/admin/caps/bulk-reallow', { token, method: 'POST', body: { cap_ids: capIds, reason } })
}

export async function verifyCapFlag(token: string, capId: string, reason?: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/caps/${encodeURIComponent(capId)}/verify-flag`, { token, method: 'POST', body: { reason } })
}

export async function unverifyCap(token: string, capId: string, reason?: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/caps/${encodeURIComponent(capId)}/unverify`, { token, method: 'POST', body: { reason } })
}

export async function verifyCapWithDemo(token: string, capId: string, file: Blob, filename: string, override = false): Promise<DemoVerifyResult> {
    const formData = new FormData()
    formData.append('file', file, filename)
    if (override) formData.append('override', 'true')
    const response = await fetch(`${API_BASE_URL}/admin/caps/${encodeURIComponent(capId)}/verify`, {
        method: 'POST',
        headers: bearerHeaders(token),
        body: formData,
    })
    try {
        return await response.json() as DemoVerifyResult
    } catch {
        return { success: false, reason: `Upload failed: ${response.statusText} (${response.status})` }
    }
}

export async function fetchAuditLog(token: string, params: AuditParams = {}, signal?: AbortSignal): Promise<AuditEntry[]> {
    const data = await apiGet<{ items: AuditEntry[] }>(`/admin/audit?${auditQuery(params)}`, { token, signal })
    return data.items
}

export async function fetchAuditLogCount(token: string, params: AuditParams = {}, signal?: AbortSignal): Promise<number> {
    const data = await apiGet<{ count: number }>(`/admin/audit/count?${auditQuery(params)}`, { token, signal })
    return data.count
}

export async function rollbackAudit(token: string, auditId: string, reason?: string): Promise<{ ok: boolean; skipped?: string[] }> {
    return apiGet(`/admin/audit/${encodeURIComponent(auditId)}/rollback`, { token, method: 'POST', body: reason ? { reason } : undefined })
}

export interface AdminMapRow {
    name: string
    active: boolean
    difficulty: number | null
    tags: string | null
    url: string | null
    changelog: string | null
    author_str: string | null
    author_ref: string | null
    author_alias: string | null
    superseded_by: string | null
    preceded_by: string | null
    added: string | null
    required_players: number
    has_screenshot: boolean
    screenshot_updated: string | null
    has_video: boolean
    video_updated_at: string | null
}

export type AdminMapSort = 'name' | 'difficulty' | 'active' | 'added'

export interface AdminMapsParams {
    search?: string
    author?: string
    difficulty?: number
    tag?: string
    active?: boolean
    sort?: AdminMapSort
    order?: 'asc' | 'desc'
    limit?: number
    offset?: number
}

function mapsQuery(params: AdminMapsParams): string {
    const qs = new URLSearchParams()
    if (params.search) qs.set('search', params.search)
    if (params.author) qs.set('author', params.author)
    if (params.difficulty != null) qs.set('difficulty', String(params.difficulty))
    if (params.tag) qs.set('tag', params.tag)
    if (params.active != null) qs.set('active', params.active ? 'true' : 'false')
    if (params.sort) qs.set('sort', params.sort)
    if (params.order) qs.set('order', params.order)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    return qs.toString()
}

export async function fetchAdminMaps(token: string, params: AdminMapsParams = {}, signal?: AbortSignal): Promise<AdminMapRow[]> {
    const data = await apiGet<{ items: AdminMapRow[] }>(`/admin/maps?${mapsQuery(params)}`, { token, signal })
    return data.items
}

export async function fetchAdminMapsCount(token: string, params: AdminMapsParams = {}, signal?: AbortSignal): Promise<number> {
    const data = await apiGet<{ count: number }>(`/admin/maps/count?${mapsQuery(params)}`, { token, signal })
    return data.count
}

export async function fetchAdminMapTags(token: string, signal?: AbortSignal): Promise<string[]> {
    const data = await apiGet<{ items: string[] }>('/admin/maps/tags', { token, signal })
    return data.items
}

export async function deleteMapScreenshot(token: string, mapName: string): Promise<AdminMapRow> {
    return apiGet<AdminMapRow>(`/admin/maps/${encodeURIComponent(mapName)}/screenshot`, { token, method: 'DELETE' })
}

export async function uploadMapVideo(token: string, mapName: string, file: Blob, filename: string): Promise<AdminMapRow> {
    const formData = new FormData()
    formData.append('file', file, filename)
    const res = await fetch(`${API_BASE_URL}/admin/maps/${encodeURIComponent(mapName)}/video`, {
        method: 'POST',
        headers: bearerHeaders(token),
        body: formData,
    })
    if (!res.ok) {
        throw await apiErrorFor(res)
    }
    const json = await res.json()
    if (json && json.success && json.data) {
        return json.data as AdminMapRow
    }
    throw new Error('Invalid response format from server')
}

export async function deleteMapVideo(token: string, mapName: string): Promise<AdminMapRow> {
    return apiGet<AdminMapRow>(`/admin/maps/${encodeURIComponent(mapName)}/video`, { token, method: 'DELETE' })
}

export interface MapvoteStatus {
    announcement: string
    last_regenerated_at: string | null
    cooldown_seconds_remaining: number
    can_regenerate: boolean
}

export async function fetchMapvoteStatus(token: string, signal?: AbortSignal): Promise<MapvoteStatus> {
    return apiGet<MapvoteStatus>('/admin/mapvote', { token, signal })
}

export async function setMapvoteAnnouncement(token: string, announcement: string): Promise<{ ok: boolean }> {
    return apiGet('/admin/mapvote/announcement', { token, method: 'POST', body: { announcement } })
}

export async function regenerateMapvote(token: string, announcement?: string): Promise<{ ok: boolean; last_regenerated_at: string | null }> {
    return apiGet('/admin/mapvote/regenerate', { token, method: 'POST', body: announcement != null ? { announcement } : {} })
}

export interface MapvoteFeatured {
    tags: string[]
    available: string[]
}

export async function fetchMapvoteFeatured(token: string, signal?: AbortSignal): Promise<MapvoteFeatured> {
    return apiGet<MapvoteFeatured>('/admin/mapvote/featured', { token, signal })
}

export async function saveMapvoteFeatured(token: string, tags: string[]): Promise<{ tags: string[] }> {
    return apiGet('/admin/mapvote/featured', { token, method: 'PUT', body: { tags } })
}

export interface AcPlayer {
    id: string
    alias: string | null
    active_title: AdminActiveTitle | null
}

export type AcSharedType = 'all' | 'hwid' | 'ip'

export interface AcSharedGroup {
    type: 'hwid' | 'ip'
    value: string
    player_count: number
    cap_count: number
    first_seen: string | null
    last_seen: string | null
    players: AcPlayer[]
}

export async function fetchAcShared(token: string, params: { type?: AcSharedType; limit?: number; offset?: number } = {}, signal?: AbortSignal): Promise<AcSharedGroup[]> {
    const qs = new URLSearchParams()
    if (params.type && params.type !== 'all') qs.set('type', params.type)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    const data = await apiGet<{ items: AcSharedGroup[] }>(`/admin/anti-cheat/shared?${qs.toString()}`, { token, signal })
    return data.items
}

export async function fetchAcSharedCount(token: string, params: { type?: AcSharedType } = {}, signal?: AbortSignal): Promise<number> {
    const qs = new URLSearchParams()
    if (params.type && params.type !== 'all') qs.set('type', params.type)
    const data = await apiGet<{ count: number }>(`/admin/anti-cheat/shared/count?${qs.toString()}`, { token, signal })
    return data.count
}

export interface AcCapDeltaRow {
    cap_id: string
    user: string
    alias: string | null
    active_title: AdminActiveTitle | null
    map: string
    cap_time_seconds: number | null
    client_cap_delta: number | null
    verified: boolean
    ip: string | null
    hwid: string | null
    btpog_id: string | null
    added: string | null
}

export type AcView = 'flagged' | 'allowed' | 'denied'

export interface AcCapDeltaParams {
    minDelta?: number
    sort?: 'risk' | 'added'
    view?: AcView
    limit?: number
    offset?: number
}

function acCapDeltaQuery(params: AcCapDeltaParams): string {
    const qs = new URLSearchParams()
    if (params.minDelta != null) qs.set('min_delta', String(params.minDelta))
    if (params.sort) qs.set('sort', params.sort)
    if (params.view) qs.set('view', params.view)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    return qs.toString()
}

export async function fetchAcCapDelta(token: string, params: AcCapDeltaParams = {}, signal?: AbortSignal): Promise<AcCapDeltaRow[]> {
    const data = await apiGet<{ items: AcCapDeltaRow[] }>(`/admin/anti-cheat/cap-delta?${acCapDeltaQuery(params)}`, { token, signal })
    return data.items
}

export async function fetchAcCapDeltaCount(token: string, params: AcCapDeltaParams = {}, signal?: AbortSignal): Promise<number> {
    const data = await apiGet<{ count: number }>(`/admin/anti-cheat/cap-delta/count?${acCapDeltaQuery(params)}`, { token, signal })
    return data.count
}

export interface AcLowFpsWrRow {
    cap_id: string
    user: string
    alias: string | null
    active_title: AdminActiveTitle | null
    map: string
    cap_time_seconds: number | null
    fps_1pc: number | null
    fps_5pc: number | null
    fps_25pc: number | null
    fps_50pc: number | null
    set_fps_min: number | null
    set_fps_max: number | null
    netspeed_min: number | null
    netspeed_max: number | null
    spawn_count: number | null
    baseline_fps: number | null
    tier: 'critical' | 'high' | 'medium' | 'low'
    flags: string[]
    added: string | null
}

export interface AcLowFpsWrParams {
    view?: AcView
    limit?: number
    offset?: number
}

function acLowFpsWrQuery(params: AcLowFpsWrParams): string {
    const qs = new URLSearchParams()
    if (params.view) qs.set('view', params.view)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    return qs.toString()
}

export async function fetchAcLowFpsWr(token: string, params: AcLowFpsWrParams = {}, signal?: AbortSignal): Promise<AcLowFpsWrRow[]> {
    const data = await apiGet<{ items: AcLowFpsWrRow[] }>(`/admin/anti-cheat/low-fps-wr?${acLowFpsWrQuery(params)}`, { token, signal })
    return data.items
}

export async function fetchAcLowFpsWrCount(token: string, params: AcLowFpsWrParams = {}, signal?: AbortSignal): Promise<number> {
    const data = await apiGet<{ count: number }>(`/admin/anti-cheat/low-fps-wr/count?${acLowFpsWrQuery(params)}`, { token, signal })
    return data.count
}

export async function allowCap(token: string, capId: string, reason?: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/anti-cheat/cap/${encodeURIComponent(capId)}/allow`, { token, method: 'POST', body: { reason } })
}

export async function unallowCap(token: string, capId: string, reason?: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/anti-cheat/cap/${encodeURIComponent(capId)}/unallow`, { token, method: 'POST', body: { reason } })
}

export async function bulkAllowCaps(token: string, capIds: string[], reason?: string): Promise<BulkCapResult> {
    return apiGet('/admin/anti-cheat/caps/bulk-allow', { token, method: 'POST', body: { cap_ids: capIds, reason } })
}

export interface AcIdentifierCap {
    cap_id: string
    user: string
    alias: string | null
    active_title: AdminActiveTitle | null
    map: string
    cap_time_seconds: number | null
    verified: boolean
    disallowed: boolean
    added: string | null
}

export interface AcIdentifierDetail {
    summary: { cap_count: number; map_count: number; player_count: number }
    total: number
    items: AcIdentifierCap[]
}

export async function fetchAcIdentifier(token: string, params: { type: 'hwid' | 'ip'; value: string; limit?: number; offset?: number }, signal?: AbortSignal): Promise<AcIdentifierDetail> {
    const qs = new URLSearchParams()
    qs.set('type', params.type)
    qs.set('value', params.value)
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.offset != null) qs.set('offset', String(params.offset))
    return apiGet<AcIdentifierDetail>(`/admin/anti-cheat/identifier?${qs.toString()}`, { token, signal })
}

export interface AcCapStats {
    cap_id: string
    user: string
    alias: string | null
    active_title: AdminActiveTitle | null
    map: string
    cap_time_seconds: number | null
    client_cap_delta: number | null
    verified: boolean
    disallowed: boolean
    added: string | null
    fps_1pc: number | null
    fps_5pc: number | null
    fps_25pc: number | null
    fps_50pc: number | null
    set_fps_min: number | null
    set_fps_max: number | null
    ping_1pc: number | null
    ping_5pc: number | null
    ping_25pc: number | null
    ping_50pc: number | null
    spawn_count: number | null
    team: number | null
    netspeed_min: number | null
    netspeed_max: number | null
    ip: string | null
    hwid: string | null
    btpog_id: string | null
}

export async function fetchAcCapStats(token: string, capId: string, signal?: AbortSignal): Promise<AcCapStats> {
    return apiGet<AcCapStats>(`/admin/anti-cheat/cap/${encodeURIComponent(capId)}`, { token, signal })
}

export type AcPopulationVerdict = 'typical' | 'below_map_normal' | 'well_below_map_normal' | 'above_map_normal' | 'insufficient_data'

export interface AcMetricCmp {
    value: number | null
    n: number
    sufficient: boolean
    p10: number | null
    p50: number | null
    p90: number | null
    min: number | null
    max: number | null
    percentile_rank: number | null
    verdict: AcPopulationVerdict
}

export interface AcMapComparison {
    cap_id: string
    map: string
    population: { n_total: number; sufficient: boolean }
    metrics: {
        fps_1pc: AcMetricCmp | null
        fps_5pc: AcMetricCmp | null
        fps_25pc: AcMetricCmp | null
        fps_50pc: AcMetricCmp | null
    }
}

export async function fetchAcCapMapComparison(token: string, capId: string, signal?: AbortSignal): Promise<AcMapComparison> {
    return apiGet<AcMapComparison>(`/admin/anti-cheat/cap/${encodeURIComponent(capId)}/map-comparison`, { token, signal })
}

export interface UpdateMapInput {
    active?: boolean
    difficulty?: number
    tags?: string | null
    author_str?: string | null
    author_ref?: string | number | null
    required_players?: number
}

export async function updateMap(token: string, name: string, input: UpdateMapInput): Promise<{ ok: boolean }> {
    return apiGet(`/admin/maps/${encodeURIComponent(name)}`, { token, method: 'PATCH', body: input })
}

export const MAP_ARCHIVE_MAX_LABEL = '1 GB'
export const MAP_ARCHIVE_MAX_BYTES = 1024 * 1024 * 1024

export interface MapArchiveUploadOptions {
    signal?: AbortSignal
    onProgress?: (progress: UploadProgress) => void
}

export function uploadMapArchive(token: string, archive: Blob, filename: string, opts: MapArchiveUploadOptions = {}): Promise<DraftUploadResult> {
    const form = new FormData()
    form.append('archive', archive, filename)
    return apiUpload<DraftUploadResult>('/admin/map-uploads', form, { token, signal: opts.signal, onProgress: opts.onProgress })
}

export async function fetchMapUploadDrafts(token: string, signal?: AbortSignal): Promise<DraftSummary[]> {
    return apiGetList<DraftSummary>('/admin/map-uploads/drafts', { token, signal })
}

export async function fetchMapUploadDraft(token: string, draftId: number, signal?: AbortSignal): Promise<Draft> {
    return apiGet<Draft>(`/admin/map-uploads/drafts/${draftId}`, { token, signal })
}

export async function discardMapUploadDraft(token: string, draftId: number): Promise<DraftDeleted> {
    return apiGet<DraftDeleted>(`/admin/map-uploads/drafts/${draftId}`, { token, method: 'DELETE' })
}

export interface MapUploadDraftPatch {
    map_name?: string
    author_str?: string | null
    author_ref?: string | null
    difficulty?: number | null
    tags?: string[]
    changelog?: string
    required_players?: number | null
    version_target?: string | null
    version_mode?: VersionMode | null
    acknowledgements?: Partial<DraftAcknowledgements>
}

export async function patchMapUploadDraft(token: string, draftId: number, patch: MapUploadDraftPatch): Promise<Draft> {
    return apiGet<Draft>(`/admin/map-uploads/drafts/${draftId}`, { token, method: 'PATCH', body: patch })
}

export function uploadMapUploadScreenshot(token: string, draftId: number, image: Blob, filename: string): Promise<Draft> {
    const form = new FormData()
    form.append('file', image, filename)
    return apiUpload<Draft>(`/admin/map-uploads/drafts/${draftId}/screenshot`, form, { token, method: 'PUT' })
}

export async function selectEmbeddedMapUploadScreenshot(token: string, draftId: number): Promise<Draft> {
    return apiGet<Draft>(`/admin/map-uploads/drafts/${draftId}/screenshot/embedded`, { token, method: 'POST' })
}

export async function removeMapUploadScreenshot(token: string, draftId: number): Promise<Draft> {
    return apiGet<Draft>(`/admin/map-uploads/drafts/${draftId}/screenshot`, { token, method: 'DELETE' })
}

export async function fetchMapUploadScreenshot(token: string, draftId: number, source: 'staged' | 'embedded', signal?: AbortSignal): Promise<Blob | null> {
    const res = await apiRequest(`/admin/map-uploads/drafts/${draftId}/screenshot?source=${source}`, { token, signal })
    if (res.status === 404) return null
    if (!res.ok) throw await apiErrorFor(res)
    return res.blob()
}

export type PublishDraftResult =
    | { kind: 'started'; publishId: number }
    | { kind: 'invalid'; draft: Draft }

export async function publishMapUploadDraft(token: string, draftId: number): Promise<PublishDraftResult> {
    const res = await apiRequest(`/admin/map-uploads/drafts/${draftId}/publish`, { token, method: 'POST' })
    const body = await res.json().catch(() => undefined) as { success?: boolean; code?: string; data?: unknown } | undefined
    if (res.status === 409 && body?.code === 'draft_invalid' && body.data && typeof body.data === 'object') {
        return { kind: 'invalid', draft: body.data as Draft }
    }
    if (!res.ok) throw apiErrorFromBody(res.status, body)
    const started = body?.success ? body.data as PublishStarted | undefined : undefined
    if (typeof started?.publish_id !== 'number') throw new Error('Invalid response format from server')
    return { kind: 'started', publishId: started.publish_id }
}

const MAP_UPLOAD_ERROR_MESSAGES: { [K in MapUploadErrorCode]: string } = {
    no_map: 'This archive has no map in it. It needs at least one .unr file.',
    bad_archive: 'This archive could not be opened. Check that it is a working zip, rar or 7z file.',
    draft_invalid: 'The draft no longer passes its checks. Fix the blocks in the report and try again.',
    too_early: 'It is too early to force this map live. Wait until the force option opens.',
    stragglers_changed: 'The hosts still missing the map have changed. Check the list and confirm again.',
    not_distributing: 'This publish is no longer waiting on hosts, so it cannot be forced live.',
}

function isMapUploadErrorCode(code: string | undefined): code is MapUploadErrorCode {
    return !!code && (MAP_UPLOAD_ERROR_CODES as readonly string[]).includes(code)
}

export function isAbortError(e: unknown): boolean {
    return e instanceof DOMException && e.name === 'AbortError'
}

export function mapUploadErrorMessage(e: unknown): string {
    if (isAbortError(e)) return 'The upload was cancelled.'
    if (e instanceof ApiError) {
        if (e.status === 413) return e.serverMessage ?? `This archive is over the ${MAP_ARCHIVE_MAX_LABEL} upload limit.`
        if (isMapUploadErrorCode(e.reason)) return MAP_UPLOAD_ERROR_MESSAGES[e.reason]
        if (e.status === 404) return 'This draft no longer exists. It may have been discarded or have expired.'
    }
    if (e instanceof Error && e.message) return e.message
    return 'Something went wrong. Please try again.'
}

export const MAP_UPLOAD_PUBLISHES_LIMIT = 20

export async function fetchMapUploadPublishes(token: string, signal?: AbortSignal, limit = MAP_UPLOAD_PUBLISHES_LIMIT): Promise<PublishSummary[]> {
    return apiGetList<PublishSummary>(`/admin/map-uploads/publishes?limit=${limit}`, { token, signal })
}

export async function fetchMapUploadPublish(token: string, publishId: number, signal?: AbortSignal): Promise<Publish> {
    return apiGet<Publish>(`/admin/map-uploads/publishes/${publishId}`, { token, signal })
}

export interface ForceActivateInput {
    confirm_hosts: string[]
}

export async function forceActivateMapUploadPublish(token: string, publishId: number, input: ForceActivateInput): Promise<Publish> {
    return apiGet<Publish>(`/admin/map-uploads/publishes/${publishId}/force-activate`, { token, method: 'POST', body: input })
}

export async function fetchMapUploadDrift(token: string, signal?: AbortSignal): Promise<DriftRow[]> {
    return apiGetList<DriftRow>('/admin/map-uploads/drift', { token, signal })
}

export interface DifficultySyncChange {
    name: string
    current: number | null
    average: number
    review_count: number
    proposed: number
}

export async function fetchDifficultySyncPreview(token: string, signal?: AbortSignal): Promise<DifficultySyncChange[]> {
    const data = await apiGet<{ changes: DifficultySyncChange[] }>('/admin/maps/difficulty-sync/preview', { token, signal })
    return data.changes
}

export async function applyDifficultySync(
    token: string,
    opts: { reason?: string; maps?: string[] },
): Promise<{ ok: boolean; count: number; changed: DifficultySyncChange[] }> {
    return apiGet('/admin/maps/difficulty-sync', { token, method: 'POST', body: { reason: opts.reason, maps: opts.maps } })
}

export type MapAuthorMatch = 'exact' | 'ci'
export type MapAuthorFlags = 'all' | 'co_authored' | 'placeholder' | 'clean'

export interface MapAuthorRow {
    author_str: string
    map_count: number
    active_map_count: number
    co_authored: boolean
    placeholder: boolean
    exact_alias_match: { id: string; alias: string | null } | null
}

export interface LinkedMapAuthorRow {
    author_ref: string
    alias: string | null
    map_count: number
    active_map_count: number
    original_str: string | null
    link_audit_id: string | null
}

export interface MapAuthorCandidate {
    id: string
    alias: string | null
    active_title: AdminActiveTitle | null
    match_type: 'exact' | 'normalized' | 'fuzzy'
    score: number
    existing_map_count: number
}

export interface MapAuthorPreviewMap {
    name: string
    active: boolean
    difficulty: number | null
    author_str: string
}

export interface MapAuthorPreview {
    author_str: string
    match: MapAuthorMatch
    map_count: number
    maps: MapAuthorPreviewMap[]
    variants: { author_str: string; map_count: number }[]
    co_authored: boolean
    placeholder: boolean
    target: {
        id: string
        alias: string | null
        active_title: AdminActiveTitle | null
        existing_map_count: number
        existing_maps: string[]
    } | null
}

export async function fetchMapAuthorStrings(
    token: string,
    params: { search?: string; sort?: 'name' | 'maps'; order?: 'asc' | 'desc'; flags?: MapAuthorFlags; limit?: number; offset?: number },
    signal?: AbortSignal,
): Promise<MapAuthorRow[]> {
    const q = new URLSearchParams()
    if (params.search) q.set('search', params.search)
    if (params.sort) q.set('sort', params.sort)
    if (params.order) q.set('order', params.order)
    if (params.flags) q.set('flags', params.flags)
    q.set('limit', String(params.limit ?? 50))
    q.set('offset', String(params.offset ?? 0))
    const data = await apiGet<{ items: MapAuthorRow[] }>(`/admin/maps/authors?${q}`, { token, signal })
    return data.items
}

export async function fetchMapAuthorStringsCount(token: string, params: { search?: string }, signal?: AbortSignal): Promise<number> {
    const q = new URLSearchParams()
    if (params.search) q.set('search', params.search)
    const data = await apiGet<{ count: number }>(`/admin/maps/authors/count?${q}`, { token, signal })
    return data.count
}

export async function fetchLinkedMapAuthors(token: string, signal?: AbortSignal): Promise<LinkedMapAuthorRow[]> {
    const data = await apiGet<{ items: LinkedMapAuthorRow[] }>('/admin/maps/authors/linked', { token, signal })
    return data.items
}

export async function fetchMapAuthorCandidates(token: string, authorStr: string, signal?: AbortSignal): Promise<MapAuthorCandidate[]> {
    const q = new URLSearchParams({ author_str: authorStr })
    const data = await apiGet<{ candidates: MapAuthorCandidate[] }>(`/admin/maps/authors/candidates?${q}`, { token, signal })
    return data.candidates
}

export async function fetchMapAuthorPreview(
    token: string,
    opts: { authorStr: string; match?: MapAuthorMatch; userId?: string },
    signal?: AbortSignal,
): Promise<MapAuthorPreview> {
    const q = new URLSearchParams({ author_str: opts.authorStr })
    if (opts.match) q.set('match', opts.match)
    if (opts.userId) q.set('user_id', opts.userId)
    return apiGet<MapAuthorPreview>(`/admin/maps/authors/preview?${q}`, { token, signal })
}

export async function linkMapAuthor(
    token: string,
    input: { authorStr: string; userId: string; match?: MapAuthorMatch; maps?: string[]; expectedMaps?: string[]; reason?: string; allowPlaceholder?: boolean },
): Promise<{
    ok: boolean
    linked_count: number
    user: { id: string; alias: string | null }
    maps: { name: string; author_str: string }[]
    audit_id: string
    warnings: string[]
}> {
    return apiGet('/admin/maps/authors/link', {
        token,
        method: 'POST',
        body: {
            author_str: input.authorStr,
            user_id: input.userId,
            match: input.match,
            maps: input.maps,
            expected_maps: input.expectedMaps,
            reason: input.reason,
            allow_placeholder: input.allowPlaceholder,
        },
    })
}

export async function unlinkMapAuthor(
    token: string,
    input: { authorStr: string; userId: string; maps?: string[]; reason?: string },
): Promise<{ ok: boolean; unlinked_count: number; maps: { name: string; author_ref: string }[] }> {
    return apiGet('/admin/maps/authors/unlink', {
        token,
        method: 'POST',
        body: { author_str: input.authorStr, user_id: input.userId, maps: input.maps, reason: input.reason },
    })
}

export type PatchChannel = 'stable' | 'rc'

export interface AdminPatch {
    id: string
    channel: string
    tag: string
    asset_name: string
    asset_url: string
    sha256: string
    exe_md5: string
    release_notes_url: string
    active: boolean
    added: string | null
}

export async function fetchAdminPatches(token: string, signal?: AbortSignal): Promise<AdminPatch[]> {
    const data = await apiGet<{ items: AdminPatch[] }>('/admin/patches', { token, signal })
    return data.items
}

export interface CreatePatchInput {
    channel: PatchChannel
    tag: string
    asset_name: string
    asset_url: string
    sha256: string
    exe_md5: string
    release_notes_url: string
    active?: boolean
}

export async function createPatch(token: string, input: CreatePatchInput): Promise<{ ok: boolean; id: string }> {
    return apiGet('/admin/patches', { token, method: 'POST', body: input })
}

export type UpdatePatchInput = Partial<CreatePatchInput>

export async function updatePatch(token: string, id: string, input: UpdatePatchInput): Promise<{ ok: boolean }> {
    return apiGet(`/admin/patches/${encodeURIComponent(id)}`, { token, method: 'PATCH', body: input })
}

export async function setPatchActive(token: string, id: string, active: boolean): Promise<{ ok: boolean }> {
    return apiGet(`/admin/patches/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`, { token, method: 'POST' })
}

export async function deletePatch(token: string, id: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/patches/${encodeURIComponent(id)}`, { token, method: 'DELETE' })
}

export interface DerivedPatch {
    asset_url: string
    asset_name: string
    sha256: string
    exe_md5: string
    release_notes_url: string
    tag: string
}

export async function derivePatch(token: string, assetUrl: string, signal?: AbortSignal): Promise<DerivedPatch> {
    return apiGet('/admin/patches/derive', { token, method: 'POST', body: { asset_url: assetUrl }, signal, timeoutMs: 120_000 })
}

export type NewsCategoryKey = string

export interface NewsCategoryDef {
    id: number
    key: string
    label: string
    colorR: number
    colorG: number
    colorB: number
    icon: string
    sortOrder: number
}

export interface AdminNewsCategory extends NewsCategoryDef {
    inUse: number
}

export interface NewsArticle {
    id: number
    category: NewsCategoryKey
    title: string
    excerpt: string
    body: string
    linkUrl?: string | null
    linkText?: string | null
    pinned: boolean
    publishedAt: string
    expiresAt?: string | null
    authorAlias?: string | null
}

export interface AdminNews extends NewsArticle {
    active: boolean
    authorId?: string | null
    createdAt: string
    updatedAt: string
}

interface NewsApiRow {
    id: number
    category: NewsCategoryKey
    title: string
    excerpt: string
    body: string
    link_url?: string | null
    link_text?: string | null
    pinned: boolean
    published_at: string
    expires_at?: string | null
    author_alias?: string | null
    active?: boolean
    author_id?: string | null
    created_at?: string
    updated_at?: string
}

interface NewsCategoryApiRow {
    id: number
    key: string
    label: string
    color_r: number
    color_g: number
    color_b: number
    icon: string
    sort_order: number
    in_use?: number
}

function toNewsArticle(row: NewsApiRow): NewsArticle {
    return {
        id: row.id,
        category: row.category,
        title: row.title,
        excerpt: row.excerpt,
        body: row.body,
        linkUrl: row.link_url ?? null,
        linkText: row.link_text ?? null,
        pinned: !!row.pinned,
        publishedAt: row.published_at,
        expiresAt: row.expires_at ?? null,
        authorAlias: row.author_alias ?? null,
    }
}

function toAdminNews(row: NewsApiRow): AdminNews {
    return {
        ...toNewsArticle(row),
        active: !!row.active,
        authorId: row.author_id ?? null,
        createdAt: row.created_at ?? '',
        updatedAt: row.updated_at ?? '',
    }
}

function toCategoryDef(row: NewsCategoryApiRow): AdminNewsCategory {
    return {
        id: row.id,
        key: row.key,
        label: row.label,
        colorR: row.color_r,
        colorG: row.color_g,
        colorB: row.color_b,
        icon: row.icon,
        sortOrder: row.sort_order,
        inUse: row.in_use ?? 0,
    }
}

export async function fetchNews(token: string, signal?: AbortSignal): Promise<NewsArticle[]> {
    const data = await apiGet<{ items: NewsApiRow[] }>('/v2/news/', { token, signal })
    return data.items.map(toNewsArticle)
}

export async function fetchNewsItem(token: string, id: number, signal?: AbortSignal): Promise<NewsArticle> {
    const row = await apiGet<NewsApiRow>(`/v2/news/${id}/`, { token, signal })
    return toNewsArticle(row)
}

export async function fetchNewsCategories(token: string, signal?: AbortSignal): Promise<NewsCategoryDef[]> {
    const data = await apiGet<{ items: NewsCategoryApiRow[] }>('/v2/news/categories/', { token, signal })
    return data.items.map(toCategoryDef)
}

export async function fetchAdminNews(token: string, signal?: AbortSignal): Promise<AdminNews[]> {
    const data = await apiGet<{ items: NewsApiRow[] }>('/admin/news', { token, signal })
    return data.items.map(toAdminNews)
}

export async function fetchAdminNewsCategories(token: string, signal?: AbortSignal): Promise<AdminNewsCategory[]> {
    const data = await apiGet<{ items: NewsCategoryApiRow[] }>('/admin/news/categories', { token, signal })
    return data.items.map(toCategoryDef)
}

export interface CreateNewsInput {
    category: NewsCategoryKey
    title: string
    excerpt: string
    body: string
    link_url?: string | null
    link_text?: string | null
    pinned?: boolean
    active?: boolean
    published_at?: string | null
    expires_at?: string | null
}

export type UpdateNewsInput = Partial<CreateNewsInput>

export async function createNews(token: string, input: CreateNewsInput): Promise<{ ok: boolean; id: string }> {
    return apiGet('/admin/news', { token, method: 'POST', body: input })
}

export async function updateNews(token: string, id: number, input: UpdateNewsInput): Promise<{ ok: boolean }> {
    return apiGet(`/admin/news/${id}`, { token, method: 'PATCH', body: input })
}

export async function setNewsActive(token: string, id: number, active: boolean): Promise<{ ok: boolean }> {
    return apiGet(`/admin/news/${id}/${active ? 'activate' : 'deactivate'}`, { token, method: 'POST' })
}

export async function deleteNews(token: string, id: number): Promise<{ ok: boolean }> {
    return apiGet(`/admin/news/${id}`, { token, method: 'DELETE' })
}

export interface CreateNewsCategoryInput {
    label: string
    key?: string
    color_r: number
    color_g: number
    color_b: number
    icon: string
    sort_order?: number
}

export async function createNewsCategory(token: string, input: CreateNewsCategoryInput): Promise<{ ok: boolean; id: string; key: string }> {
    return apiGet('/admin/news/categories', { token, method: 'POST', body: input })
}

export async function updateNewsCategory(token: string, id: number, input: Partial<CreateNewsCategoryInput>): Promise<{ ok: boolean }> {
    return apiGet(`/admin/news/categories/${id}`, { token, method: 'PATCH', body: input })
}

export async function deleteNewsCategory(token: string, id: number): Promise<{ ok: boolean }> {
    return apiGet(`/admin/news/categories/${id}`, { token, method: 'DELETE' })
}

export async function logLauncherStartup(accessToken: string): Promise<void> {
    if (IS_WEB) return
    try {
        const version = await window.conveyor.app.version()
        const osInfo = await window.conveyor.app.getOSInfo()

        const response = await fetch(`${API_BASE_URL}/launcher/activity/`, {
            method: 'POST',
            headers: {
                ...bearerHeaders(accessToken),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                launcher_version: version,
                os_platform: osInfo.platform,
                os_release: osInfo.release,
                os_arch: osInfo.arch
            })
        })

        if (!response.ok) {
            console.warn(`Failed to log launcher startup: ${response.statusText} (${response.status})`)
        }
    } catch (error) {
        console.error('Error logging launcher startup:', error)
    }
}

const DEFAULT_MAP_COLUMNS = [
    'name', 'added', 'difficulty', 'tags',
    'author', 'author_str', 'author_ref',
    'world_record', 'champion_medal', 'gold_medal', 'silver_medal', 'bronze_medal',
    'active', 'required_players',
]

const MAP_METADATA_COLUMNS = [
    'name', 'added', 'difficulty', 'tags', 'author', 'author_str', 'author_ref',
    'world_record', 'champion_medal', 'gold_medal', 'silver_medal', 'bronze_medal',
    'required_players', 'has_screenshot', 'screenshot_updated',
]

function buildMapQuery(params: MapListParams, defaultActive = true): string {
    const usp = new URLSearchParams()

    if (params.limit !== undefined) usp.set('limit', String(params.limit))
    if (params.offset !== undefined) usp.set('offset', String(params.offset))
    if (params.name) usp.set('name', params.name)
    if (params.author) usp.set('author', params.author)
    if (params.authorRef !== undefined) usp.set('author_ref', String(params.authorRef))
    if (params.tag) usp.set('tag', params.tag)
    if (params.difficulty !== undefined) usp.set('difficulty', String(params.difficulty))
    if (params.difficultyMin !== undefined) usp.set('difficulty_min', String(params.difficultyMin))
    if (params.difficultyMax !== undefined) usp.set('difficulty_max', String(params.difficultyMax))
    if (params.addedSince) usp.set('added_since', params.addedSince)
    if (params.addedUntil) usp.set('added_until', params.addedUntil)
    if (params.active !== undefined) usp.set('active', String(params.active))
    else if (defaultActive) usp.set('active', 'true')
    if (params.sort) usp.set('sort', params.sort)
    if (params.order) usp.set('order', params.order)
    if (params.randomize) usp.set('randomize', 'true')
    if (params.exclude?.length) usp.set('exclude', params.exclude.join(','))

    const cols = params.columns ?? DEFAULT_MAP_COLUMNS
    usp.set('columns', cols.join(','))

    return usp.toString()
}

export async function fetchMaps(accessToken: string, params: MapListParams = {}): Promise<Map[]> {
    const response = await apiRequest(`/maps/?${buildMapQuery(params)}`, { token: accessToken })
    if (!response.ok) throw new Error(`Failed to fetch maps: ${response.statusText} (${response.status})`)
    const json = await response.json()
    if (json?.success && Array.isArray(json.data)) return json.data as Map[]
    return []
}

export async function fetchMap(accessToken: string, mapName: string, columns?: string[]): Promise<MapMetadata | null> {
    try {
        const qs = columns?.length ? `?columns=${columns.join(',')}` : ''
        return await apiGet<MapMetadata>(`/maps/${encodeURIComponent(mapName)}${qs}`, { token: accessToken })
    } catch (error) {
        console.error('Error fetching map:', error)
        return null
    }
}

export async function fetchMapsMetadata(accessToken: string): Promise<MapMetadata[]> {
    const rows = await fetchMaps(accessToken, {
        columns: MAP_METADATA_COLUMNS,
        active: true,
    })
    return rows as unknown as MapMetadata[]
}

export async function fetchMedalHunt(accessToken: string, signal?: AbortSignal): Promise<MedalHuntOpportunity[]> {
    const data = await apiGet<{ opportunities?: unknown }>('/v2/summary/medal_hunt', { token: accessToken, signal })
    return Array.isArray(data?.opportunities) ? (data.opportunities as MedalHuntOpportunity[]) : []
}

export async function fetchBestCaps(accessToken: string, userId: string | number): Promise<BestCap[]> {
    try {
        return await apiGet<BestCap[]>(`/caps/capped_maps/${userId}`, { token: accessToken })
    } catch (error) {
        console.error('Error fetching best caps:', error)
        return []
    }
}

export async function fetchMapAuthors(accessToken: string, activeOnly = true): Promise<string[]> {
    try {
        const response = await fetch(`${API_BASE_URL}/maps/authors/?active=${activeOnly}`, {
            headers: bearerHeaders(accessToken)
        })

        if (!response.ok) {
            throw new Error(`Failed to fetch map authors: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (json.success && Array.isArray(json.data)) {
            return json.data as string[]
        }

        return []
    } catch (error) {
        console.error('Error fetching map authors:', error)
        return []
    }
}

export async function uploadOwnMapScreenshot(accessToken: string, mapName: string, file: Blob, filename: string): Promise<MapMetadata> {
    const formData = new FormData()
    formData.append('file', file, filename)
    const res = await fetch(`${API_BASE_URL}/maps/${encodeURIComponent(mapName)}/screenshot`, {
        method: 'POST',
        headers: bearerHeaders(accessToken),
        body: formData,
    })
    if (!res.ok) {
        throw await apiErrorFor(res)
    }
    const json = await res.json()
    if (json && json.success && json.data) {
        return json.data as MapMetadata
    }
    throw new Error('Invalid response format from server')
}

export async function fetchMapsCount(accessToken: string, params: MapCountParams = {}): Promise<number> {
    try {
        const usp = new URLSearchParams()
        if (params.name) usp.set('name', params.name)
        if (params.author) usp.set('author', params.author)
        if (params.authorRef !== undefined) usp.set('author_ref', String(params.authorRef))
        if (params.tag) usp.set('tag', params.tag)
        if (params.difficulty !== undefined) usp.set('difficulty', String(params.difficulty))
        if (params.difficultyMin !== undefined) usp.set('difficulty_min', String(params.difficultyMin))
        if (params.difficultyMax !== undefined) usp.set('difficulty_max', String(params.difficultyMax))
        if (params.addedSince) usp.set('added_since', params.addedSince)
        if (params.addedUntil) usp.set('added_until', params.addedUntil)
        usp.set('active', params.active === undefined ? 'true' : String(params.active))

        const response = await fetch(`${API_BASE_URL}/maps/count/?${usp.toString()}`, {
            headers: bearerHeaders(accessToken)
        })

        if (!response.ok) {
            throw new Error(`Failed to fetch maps count: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (json.success && json.data) {
            return asNum(json.data.count)
        }

        throw new Error('Invalid response format from server')
    } catch (error) {
        console.error('Error fetching maps count:', error)
        throw error
    }
}
export async function fetchLatestActivity(accessToken: string): Promise<LauncherActivity | null> {
    try {
        const response = await fetch(`${API_BASE_URL}/launcher/activity/latest`, {
            headers: bearerHeaders(accessToken)
        })

        if (!response.ok) {
            if (response.status === 404) return null
            throw new Error(`Failed to fetch latest activity: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (json.success) {
            return json.data as LauncherActivity
        }

        return null
    } catch (error) {
        console.error('Error fetching latest activity:', error)
        return null
    }
}

export interface WorldRecordsParams {
    limit?: number
    offset?: number
    search?: string
    sort?: 'asc' | 'desc'
    sortBy?: 'map' | 'holder' | 'time' | 'difficulty' | 'date'
    addedSince?: string
    maps?: string
    users?: string
    difficulties?: string
    years?: string
    timeRanges?: string
}

const WR_SORT_BY_PARAM: { [K in NonNullable<WorldRecordsParams['sortBy']>]: string } = {
    map: 'map',
    holder: 'holder',
    time: 'time',
    difficulty: 'difficulty',
    date: 'added',
}

function buildWorldRecordsQuery(params: WorldRecordsParams): URLSearchParams {
    const usp = new URLSearchParams()
    if (params.limit !== undefined) usp.set('limit', String(params.limit))
    if (params.offset !== undefined) usp.set('offset', String(params.offset))
    if (params.search) usp.set('search', params.search)
    if (params.sort) usp.set('sort', params.sort)
    if (params.sortBy) usp.set('sort_by', WR_SORT_BY_PARAM[params.sortBy])
    if (params.addedSince) usp.set('added_since', params.addedSince)
    if (params.maps) usp.set('maps', params.maps)
    if (params.users) usp.set('users', params.users)
    if (params.difficulties) usp.set('difficulties', params.difficulties)
    if (params.years) usp.set('years', params.years)
    if (params.timeRanges) usp.set('time_ranges', params.timeRanges)
    return usp
}

export async function fetchWorldRecords(accessToken: string, params: WorldRecordsParams = {}): Promise<Record[]> {
    const response = await apiRequest(`/v2/world_records/?${buildWorldRecordsQuery(params).toString()}`, { token: accessToken })
    if (!response.ok) throw new Error(`Failed to fetch world records: ${response.statusText} (${response.status})`)
    const json = await response.json()
    if (json?.success && Array.isArray(json.data)) return json.data as Record[]
    return []
}

export async function fetchWorldRecordsCount(accessToken: string, params: WorldRecordsParams = {}): Promise<number> {
    const usp = buildWorldRecordsQuery({ ...params, limit: undefined, offset: undefined, sort: undefined, sortBy: undefined })
    usp.set('count', 'true')
    const data = await apiGet<{ count: number }>(`/v2/world_records/?${usp.toString()}`, { token: accessToken })
    return data.count
}

export interface RusherRow {
    user_id: string
    alias: string
    active_title?: ActiveTitle | null
    count: number
    median: number | null
    average: number | null
}

export interface RushersPage {
    total: number
    total_records: number
    max_count: number
    items: RusherRow[]
}

export async function fetchRushers(
    accessToken: string,
    params: { limit?: number; offset?: number; search?: string } = {},
): Promise<RushersPage> {
    const usp = new URLSearchParams()
    if (params.limit !== undefined) usp.set('limit', String(params.limit))
    if (params.offset !== undefined) usp.set('offset', String(params.offset))
    if (params.search) usp.set('search', params.search)
    return apiGet<RushersPage>(`/v2/world_records/rushers/?${usp.toString()}`, { token: accessToken })
}

export interface WorldRecordHolderOption {
    user_id: string
    alias: string
    count: number
}

export interface WorldRecordFilterOptions {
    holders: WorldRecordHolderOption[]
    years: number[]
}

export async function fetchWorldRecordFilterOptions(accessToken: string): Promise<WorldRecordFilterOptions> {
    return apiGet<WorldRecordFilterOptions>('/v2/world_records/filter_options/', { token: accessToken })
}

export interface WorldRecordProgressionEntry {
    cap_id: string
    user_id: string | null
    alias: string | null
    cap_time_seconds: number
    added: string | null
    active_title: ActiveTitle | null
    members?: SummaryTeamMember[] | null
}

export async function fetchWorldRecordProgression(accessToken: string, mapName: string): Promise<WorldRecordProgressionEntry[]> {
    const url = `${API_BASE_URL}/v2/world_records/progression/${encodeURIComponent(mapName)}`
    try {
        const res = await fetch(url, { headers: bearerHeaders(accessToken) })
        if (!res.ok) return []
        const json = await res.json()
        if (json.success && Array.isArray(json.data)) {
            return json.data as WorldRecordProgressionEntry[]
        }
        return []
    } catch {
        return []
    }
}

export async function fetchMapCapsCount(accessToken: string, mapName: string): Promise<number> {
    const url = `${API_BASE_URL}/caps/count/?map=${encodeURIComponent(mapName)}`
    try {
        const res = await fetch(url, { headers: bearerHeaders(accessToken) })
        if (!res.ok) return 0
        const json = await res.json()
        if (json.success && json.data && typeof json.data.count === 'number') {
            return json.data.count
        }
        return 0
    } catch {
        return 0
    }
}

export async function fetchUserCapCountForMap(accessToken: string, userId: string | number, mapName: string): Promise<number> {
    const url = `${API_BASE_URL}/caps/count/?user=${encodeURIComponent(String(userId))}&map=${encodeURIComponent(mapName)}`
    try {
        const res = await fetch(url, { headers: bearerHeaders(accessToken) })
        if (!res.ok) return 0
        const json = await res.json()
        if (json.success && json.data && typeof json.data.count === 'number') {
            return json.data.count
        }
        return 0
    } catch {
        return 0
    }
}

export async function fetchWorldRecordsForMaps(accessToken: string, mapNames: string[]): Promise<Record[]> {
    if (mapNames.length === 0) return []
    const mapsParam = encodeURIComponent(mapNames.join(','))
    const url = `${API_BASE_URL}/v2/world_records/?maps=${mapsParam}&limit=${mapNames.length}`
    try {
        const res = await fetch(url, { headers: bearerHeaders(accessToken) })
        if (!res.ok) return []
        const json = await res.json()
        if (json.success && Array.isArray(json.data)) return json.data as Record[]
        return []
    } catch {
        return []
    }
}

export type ReplaySource = 'utrecorder'

export interface ReplayVideo {
    source: ReplaySource
    mp4_url: string
    view_url: string | null
    fps: number | null
}

export interface LeaderboardEntry {
    map: string
    user: string
    cap_time_seconds: number
    added: string
    alias: string
    cap_type: number
    verified: boolean
    id: string
    team?: number | null
    active_title?: ActiveTitle | null
    has_ghost?: boolean
    zone_checkpoints?: string | null
    disallowed?: boolean
}

export async function fetchMapLeaderboard(accessToken: string, mapName: string, verifiedOnly = false): Promise<LeaderboardEntry[]> {
    try {
        const params = verifiedOnly ? '?verified=true' : ''
        const res = await fetch(`${API_BASE_URL}/caps/leaderboard/map/${encodeURIComponent(mapName)}${params}`, {
            headers: bearerHeaders(accessToken),
        })
        if (!res.ok) return []
        const json = await res.json()
        if (json.success && Array.isArray(json.data)) return json.data as LeaderboardEntry[]
        return []
    } catch {
        return []
    }
}

export interface TeamRunMember {
    user: string
    alias: string
    cap_id: string
    cap_time_seconds: number | null
    verified: boolean
    disallowed?: boolean
    active_title?: ActiveTitle | null
    team?: number | null
    has_ghost?: boolean
    has_zones?: boolean
}

export type TeamRunState = 'incomplete' | 'pending' | 'verified' | 'disallowed'

export interface TeamLeaderboardEntry {
    id: string
    map: string
    added: string
    cap_time_seconds: number
    verified: boolean
    complete: boolean
    disallowed: boolean
    state: TeamRunState
    team_size: number
    user: string
    medal: number
    members: TeamRunMember[]
}

export interface TeamRunStatus {
    complete: boolean
    verified: boolean
    disallowed: boolean
    state: TeamRunState
    invalid_reason?: string | null
    team_time_seconds: number | null
    team_cap_id: string
    members: TeamRunMember[]
    is_combination_best_verified: boolean
    is_combination_best_unverified: boolean
    is_world_record: boolean
}

export interface TeamMapLeaderboardOptions {
    verifiedLimit?: number
    unverifiedLimit?: number
    member?: string | number
    before?: string
    columns?: string[]
    signal?: AbortSignal
}

export async function fetchTeamMapLeaderboard(
    accessToken: string,
    mapName: string,
    opts: TeamMapLeaderboardOptions = {},
): Promise<TeamLeaderboardEntry[]> {
    const usp = new URLSearchParams()
    if (opts.verifiedLimit != null) usp.set('verified_limit', String(opts.verifiedLimit))
    if (opts.unverifiedLimit != null) usp.set('unverified_limit', String(opts.unverifiedLimit))
    if (opts.member != null) usp.set('member', String(opts.member))
    if (opts.before) usp.set('before', opts.before)
    if (opts.columns?.length) usp.set('columns', opts.columns.join(','))
    const qs = usp.toString()
    const res = await fetch(
        `${API_BASE_URL}/caps/leaderboard/team/map/${encodeURIComponent(mapName)}${qs ? `?${qs}` : ''}`,
        { headers: bearerHeaders(accessToken), signal: opts.signal },
    )
    if (!res.ok) {
        throw new Error(`Failed to fetch team leaderboard: ${res.statusText} (${res.status})`)
    }
    const json = await res.json()
    if (!json.success || (json.data != null && !Array.isArray(json.data))) {
        throw new Error('Invalid team leaderboard response')
    }
    return asArray<TeamLeaderboardEntry>(json.data).map(entry => ({
        ...entry,
        members: asArray(entry.members),
    }))
}

export interface TeamMapUserStats {
    personal_best_seconds: number | null
    verified: boolean | null
    medal: number | null
    cap_type: number
    rank: number | null
    total_ranks: number
    total_runs: number
    team_cap_id: string | null
    team_run_id: string | null
    added: string | null
}

export async function fetchUserTeamMapStats(
    accessToken: string,
    userId: string | number,
    mapName: string,
): Promise<TeamMapUserStats | null> {
    try {
        const res = await fetch(
            `${API_BASE_URL}/caps/team/stats/${encodeURIComponent(String(userId))}/${encodeURIComponent(mapName)}`,
            { headers: bearerHeaders(accessToken) },
        )
        if (!res.ok) return null
        const json = await res.json()
        if (json.success && json.data) return json.data as TeamMapUserStats
        return null
    } catch {
        return null
    }
}

export async function fetchTeamRunStatus(
    accessToken: string,
    teamRunId: string,
    signal?: AbortSignal,
): Promise<TeamRunStatus | null> {
    try {
        const res = await fetch(`${API_BASE_URL}/caps/team_runs/${encodeURIComponent(teamRunId)}`, {
            headers: bearerHeaders(accessToken),
            signal,
        })
        if (!res.ok) return null
        const json = await res.json()
        if (json.success && json.data) return json.data as TeamRunStatus
        return null
    } catch {
        return null
    }
}

export interface TeamCapDetailMember {
    user: string
    alias: string | null
    active_title: ActiveTitle | null
    cap_id: string
    cap_time_seconds: number | null
    verified: boolean
    disallowed: boolean
    has_demo: boolean
    cap?: CapRecord
}

export interface TeamCapMedalThresholds {
    world_record: number | null
    champion: number | null
    gold: number | null
    silver: number | null
    bronze: number | null
}

export interface TeamCapDeltas {
    world_record: number | null
    champion: number | null
    gold: number | null
    silver: number | null
    bronze: number | null
}

export interface TeamCapDetail {
    id: string
    team_run_id: string
    team_cap_id: string
    map: string
    team_size: number
    member_key: string | null
    team_time_seconds: number | null
    cap_type: number
    medal: number
    complete: boolean
    verified: boolean
    disallowed: boolean
    state: TeamRunState
    invalid_reason?: string | null
    public_server: string | null
    added: string | null
    completed_at: string | null
    verified_at: string | null
    members: TeamCapDetailMember[]
    is_world_record: boolean
    is_combination_best_verified: boolean
    is_combination_best_unverified: boolean
    wr_time_seconds: number | null
    rank_on_map: number | null
    total_on_map: number | null
    medals: TeamCapMedalThresholds | null
    deltas: TeamCapDeltas | null
    server: { name: string | null; region: string | null }
}

export async function fetchTeamCapDetail(
    accessToken: string,
    teamCapId: string,
    signal?: AbortSignal,
): Promise<TeamCapDetail | null> {
    try {
        const res = await fetch(`${API_BASE_URL}/caps/team_caps/${encodeURIComponent(teamCapId)}/detail`, {
            headers: bearerHeaders(accessToken),
            signal,
        })
        if (!res.ok) return null
        const json = await res.json()
        if (!json.success || !json.data || typeof json.data !== 'object') return null
        const raw = json.data
        const server = raw.server && typeof raw.server === 'object' ? raw.server : {}
        return {
            ...raw,
            members: asArray(raw.members),
            total_on_map: raw.total_on_map == null ? null : asNum(raw.total_on_map),
            medals: asNonEmptyObj<TeamCapMedalThresholds>(raw.medals),
            deltas: asNonEmptyObj<TeamCapDeltas>(raw.deltas),
            server: { name: server.name ?? null, region: server.region ?? null },
        } as TeamCapDetail
    } catch {
        return null
    }
}

export async function fetchReplayVideo(capId: string): Promise<ReplayVideo | null> {
    try {
        const res = await fetch(`${GATEWAY_BASE_URL}/replays/${capId}`)
        if (!res.ok) return null
        const data = await res.json() as ReplayVideo
        return typeof data?.mp4_url === 'string' && data.mp4_url ? data : null
    } catch {
        return null
    }
}

export interface CapCheckpoint {
    zone: string
    cumulative: number
    segment: number
}

export interface CapNeighbor {
    rank: number
    id: string
    user: string
    alias: string | null
    cap_time_seconds: number
    active_title: ActiveTitle | null
}

export interface CapRecord {
    id: string
    user: string | number
    map: string
    alias?: string | null
    cap_time_seconds: number
    client_cap_delta?: number | null
    added?: string | null
    verified: boolean
    disallowed: boolean
    cap_type: number
    medal: number
    engine?: string | null
    renderer?: string | null
    spawn_count?: number | null
    team?: number | null
    team_run_id?: string | null
    netspeed_min?: number | null
    netspeed_max?: number | null
    fps_1pc?: number | null
    fps_5pc?: number | null
    fps_25pc?: number | null
    fps_50pc?: number | null
    ping_1pc?: number | null
    ping_5pc?: number | null
    ping_25pc?: number | null
    ping_50pc?: number | null
    active_title?: ActiveTitle | null
    has_ghost?: boolean
    zone_checkpoints?: string | null
    [key: string]: unknown
}

export interface CapDeltas {
    wr: number | null
    champion: number | null
    gold: number | null
    silver: number | null
    bronze: number | null
}

export interface CapMedalThresholds {
    world_record: number | null
    champion: number | null
    gold: number | null
    silver: number | null
    bronze: number | null
}

export interface CapCompareCandidate {
    id: string
    user: string
    alias: string | null
    cap_time_seconds: number
    has_ghost?: boolean
}

export interface CapDetailRush {
    place: number
    players: number
    place_points: number
}

export interface CapDetail {
    cap: CapRecord
    checkpoints: CapCheckpoint[]
    has_checkpoints: boolean
    compare_candidates: CapCompareCandidate[]
    wr_checkpoints: CapCheckpoint[]
    wr_cap_id: string | null
    wr_time_seconds: number | null
    rank_on_map: number | null
    total_on_map: number | null
    neighbors: { above: CapNeighbor[]; below: CapNeighbor[] }
    deltas: CapDeltas
    medals: CapMedalThresholds
    server: { name: string | null; region: string | null }
    rush?: CapDetailRush | null
}

function normaliseCapDeltas(raw: any): CapDeltas {
    const d = raw && typeof raw === 'object' ? raw : {}
    return {
        wr: d.wr ?? null,
        champion: d.champion ?? null,
        gold: d.gold ?? null,
        silver: d.silver ?? null,
        bronze: d.bronze ?? null,
    }
}

function normaliseCapMedals(raw: any): CapMedalThresholds {
    const m = raw && typeof raw === 'object' ? raw : {}
    return {
        world_record: m.world_record ?? null,
        champion: m.champion ?? null,
        gold: m.gold ?? null,
        silver: m.silver ?? null,
        bronze: m.bronze ?? null,
    }
}

function normaliseCapDetailRush(raw: unknown): CapDetailRush | null {
    const rush = asNonEmptyObj<CapDetailRush>(raw)
    return rush && { place: asNum(rush.place), players: asNum(rush.players), place_points: asNum(rush.place_points) }
}

function normaliseCapDetail(raw: any): CapDetail | null {
    if (!raw || typeof raw !== 'object' || !raw.cap || typeof raw.cap !== 'object') return null
    const neighbors = raw.neighbors && typeof raw.neighbors === 'object' ? raw.neighbors : {}
    const server = raw.server && typeof raw.server === 'object' ? raw.server : {}
    return {
        cap: raw.cap,
        checkpoints: asArray(raw.checkpoints),
        has_checkpoints: Boolean(raw.has_checkpoints),
        compare_candidates: asArray(raw.compare_candidates),
        wr_checkpoints: asArray(raw.wr_checkpoints),
        wr_cap_id: raw.wr_cap_id ?? null,
        wr_time_seconds: raw.wr_time_seconds ?? null,
        rank_on_map: raw.rank_on_map == null ? null : asNum(raw.rank_on_map),
        total_on_map: raw.total_on_map == null ? null : asNum(raw.total_on_map),
        neighbors: { above: asArray(neighbors.above), below: asArray(neighbors.below) },
        deltas: normaliseCapDeltas(raw.deltas),
        medals: normaliseCapMedals(raw.medals),
        server: { name: server.name ?? null, region: server.region ?? null },
        rush: normaliseCapDetailRush(raw.rush),
    }
}

export async function fetchCapDetail(accessToken: string, capId: string, signal?: AbortSignal): Promise<CapDetail | null> {
    try {
        const raw = await apiGet<unknown>(`/caps/${encodeURIComponent(capId)}/detail`, { token: accessToken, signal })
        return normaliseCapDetail(raw)
    } catch (e) {
        console.error('fetchCapDetail failed', e)
        return null
    }
}

export const CAP_COMPARISON_STATES = ['aligned', 'routes_differ'] as const

export type CapComparisonState = (typeof CAP_COMPARISON_STATES)[number]

export const CAP_COMPARISON_ERROR_CODES = [
    'bad_request',
    'cap_not_found',
    'different_map',
    'different_side',
    'no_ghost',
    'unreadable_ghost',
] as const

export type CapComparisonErrorCode = (typeof CAP_COMPARISON_ERROR_CODES)[number]

export interface CapComparisonRun {
    cap_id: string
    user: string
    alias: string | null
    team: number
    cap_time_ms: number
}

export type CapComparisonPoint = [t_ms: number, delta_ms: number]

export interface CapComparisonSeparation {
    start_ms: number
    end_ms: number
    start_delta_ms: number
    end_delta_ms: number
    rejoined: boolean
}

export interface CapComparisonSector {
    index: number
    end_ms: number
    split_ms: number
    delta_split_ms: number
    delta_total_ms: number
    separated: boolean
    runner_distance_uu: number
    reference_distance_uu: number
    delta_speed_ms: number
    delta_line_ms: number
    runner_speed_uu_s: number
    reference_speed_uu_s: number
}

export type CapComparisonSpeedPoint = [t_ms: number, uu_per_s: number]

export interface CapComparisonSpeed {
    runner: CapComparisonSpeedPoint[][]
    reference: CapComparisonSpeedPoint[][]
}

export interface CapComparison {
    algo_version: number
    state: CapComparisonState
    runner: CapComparisonRun
    reference: CapComparisonRun
    duration_ms: number
    final_delta_ms: number
    coverage: number
    segments: CapComparisonPoint[][]
    separations: CapComparisonSeparation[]
    sectors: CapComparisonSector[]
    speed: CapComparisonSpeed
}

export const COMPARISON_READ_VERSION = '2'

const SECTOR_NUMBERS = [
    'runner_distance_uu',
    'reference_distance_uu',
    'delta_speed_ms',
    'delta_line_ms',
    'runner_speed_uu_s',
    'reference_speed_uu_s',
] as const satisfies readonly (keyof CapComparisonSector)[]

function comparisonQuery(runnerCapId: string, referenceCapId: string): string {
    return new URLSearchParams({ runner: runnerCapId, reference: referenceCapId, v: COMPARISON_READ_VERSION }).toString()
}

function isComparisonSector(raw: unknown): boolean {
    if (!raw || typeof raw !== 'object') return false
    const sector = raw as { [key: string]: unknown }
    return SECTOR_NUMBERS.every(key => typeof sector[key] === 'number' && Number.isFinite(sector[key]))
}

function isCapComparison(raw: unknown): raw is CapComparison {
    if (!raw || typeof raw !== 'object') return false
    const body = raw as Partial<CapComparison>
    return (
        CAP_COMPARISON_STATES.includes(body.state as CapComparisonState)
        && typeof body.duration_ms === 'number'
        && typeof body.final_delta_ms === 'number'
        && !!body.runner && typeof body.runner === 'object'
        && !!body.reference && typeof body.reference === 'object'
        && Array.isArray(body.segments)
        && Array.isArray(body.separations)
        && Array.isArray(body.sectors)
        && body.sectors.every(isComparisonSector)
        && !!body.speed && typeof body.speed === 'object'
        && Array.isArray(body.speed.runner)
        && Array.isArray(body.speed.reference)
    )
}

export async function fetchCapComparison(
    runnerCapId: string,
    referenceCapId: string,
    signal?: AbortSignal,
): Promise<CapComparison | null> {
    try {
        const res = await apiRequest(`/ghosts/compare?${comparisonQuery(runnerCapId, referenceCapId)}`, { signal })
        if (res.status !== 200) return null
        const json = await res.json()
        if (!json || json.success !== true || !isCapComparison(json.data)) return null
        return json.data
    } catch {
        return null
    }
}

export const MOVE_AIR = 1

export type CapMotionSample = [t_ms: number, uu_per_s: number, state: number]

export type CapMotionEventKind = 'dodge' | 'jump' | 'kick'

export type CapMotionDirection = 'L' | 'R' | 'F' | 'B'

export interface CapMotionEvent {
    t_ms: number
    kind: CapMotionEventKind
    direction: CapMotionDirection | null
}

export interface CapMotionRun {
    segments: CapMotionSample[][]
    events: CapMotionEvent[]
}

export interface CapComparisonMotion {
    algo_version: number
    duration_ms: number
    runner: CapMotionRun
    reference: CapMotionRun
}

function isMotionRun(raw: unknown): raw is CapMotionRun {
    if (!raw || typeof raw !== 'object') return false
    const run = raw as Partial<CapMotionRun>
    return Array.isArray(run.segments) && Array.isArray(run.events)
}

function isCapComparisonMotion(raw: unknown): raw is CapComparisonMotion {
    if (!raw || typeof raw !== 'object') return false
    const body = raw as Partial<CapComparisonMotion>
    return typeof body.duration_ms === 'number' && isMotionRun(body.runner) && isMotionRun(body.reference)
}

export async function fetchCapComparisonMotion(
    runnerCapId: string,
    referenceCapId: string,
    signal?: AbortSignal,
): Promise<CapComparisonMotion | null> {
    try {
        const res = await apiRequest(`/ghosts/compare/motion?${comparisonQuery(runnerCapId, referenceCapId)}`, { signal })
        if (res.status !== 200) return null
        const json = await res.json()
        if (!json || json.success !== true || !isCapComparisonMotion(json.data)) return null
        return json.data
    } catch {
        return null
    }
}

export const TEAM_COMPARISON_PAIR_STATES = ['aligned', 'routes_differ', 'zones'] as const

export type TeamComparisonPairState = (typeof TEAM_COMPARISON_PAIR_STATES)[number]

export const TEAM_COMPARISON_BASES = ['ghost', 'zones'] as const

export type TeamComparisonBasis = (typeof TEAM_COMPARISON_BASES)[number]

export const TEAM_COMPARISON_ERROR_CODES = ['bad_request', 'team_cap_not_found', 'different_map'] as const

export type TeamComparisonErrorCode = (typeof TEAM_COMPARISON_ERROR_CODES)[number]

export const TEAM_SPLIT_CAP_ZONE = 'CAP'

export interface TeamComparisonMember {
    cap_id: string
    user: string
    alias: string | null
    team: number | null
    cap_time_ms: number
    has_ghost: boolean
    has_zones: boolean
}

export interface TeamComparisonTeam {
    team_cap_id: string
    team_run_id: string
    team_time_ms: number
    members: TeamComparisonMember[]
}

export interface TeamComparisonCandidate {
    runner_cap_id: string
    reference_cap_id: string
    basis: TeamComparisonBasis
    score: number
}

export interface TeamComparisonPair extends TeamComparisonCandidate {
    state: TeamComparisonPairState
}

export interface TeamSplit {
    zone: string
    reference_ms: number
    runner_ms: number
    delta_ms: number
    reference_member_cap_id: string
    runner_member_cap_id: string
}

export interface TeamComparison {
    runner: TeamComparisonTeam
    reference: TeamComparisonTeam
    final_delta_ms: number
    pairs: TeamComparisonPair[]
    unpaired: string[]
    candidates: TeamComparisonCandidate[]
    team_splits: TeamSplit[]
}

type Fields = { [key: string]: unknown }

function isFields(raw: unknown): raw is Fields {
    return !!raw && typeof raw === 'object' && !Array.isArray(raw)
}

function isFiniteNumber(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value)
}

function isTeamComparisonMember(raw: unknown): boolean {
    return (
        isFields(raw)
        && typeof raw.cap_id === 'string'
        && typeof raw.user === 'string'
        && (raw.alias === null || typeof raw.alias === 'string')
        && (raw.team === null || isFiniteNumber(raw.team))
        && isFiniteNumber(raw.cap_time_ms)
        && typeof raw.has_ghost === 'boolean'
        && typeof raw.has_zones === 'boolean'
    )
}

function isTeamComparisonTeam(raw: unknown): boolean {
    return (
        isFields(raw)
        && typeof raw.team_cap_id === 'string'
        && typeof raw.team_run_id === 'string'
        && isFiniteNumber(raw.team_time_ms)
        && Array.isArray(raw.members)
        && raw.members.every(isTeamComparisonMember)
    )
}

function isTeamComparisonCandidate(raw: unknown): raw is Fields {
    return (
        isFields(raw)
        && typeof raw.runner_cap_id === 'string'
        && typeof raw.reference_cap_id === 'string'
        && TEAM_COMPARISON_BASES.includes(raw.basis as TeamComparisonBasis)
        && isFiniteNumber(raw.score)
    )
}

function isTeamComparisonPair(raw: unknown): boolean {
    return isTeamComparisonCandidate(raw) && TEAM_COMPARISON_PAIR_STATES.includes(raw.state as TeamComparisonPairState)
}

function isTeamSplit(raw: unknown): boolean {
    return (
        isFields(raw)
        && typeof raw.zone === 'string'
        && isFiniteNumber(raw.reference_ms)
        && isFiniteNumber(raw.runner_ms)
        && isFiniteNumber(raw.delta_ms)
        && typeof raw.reference_member_cap_id === 'string'
        && typeof raw.runner_member_cap_id === 'string'
    )
}

function isTeamComparison(raw: unknown): raw is TeamComparison {
    return (
        isFields(raw)
        && isTeamComparisonTeam(raw.runner)
        && isTeamComparisonTeam(raw.reference)
        && isFiniteNumber(raw.final_delta_ms)
        && Array.isArray(raw.pairs)
        && raw.pairs.every(isTeamComparisonPair)
        && Array.isArray(raw.unpaired)
        && raw.unpaired.every(id => typeof id === 'string')
        && Array.isArray(raw.candidates)
        && raw.candidates.every(isTeamComparisonCandidate)
        && Array.isArray(raw.team_splits)
        && raw.team_splits.length > 0
        && raw.team_splits.every(isTeamSplit)
        && (raw.team_splits.at(-1) as TeamSplit).zone === TEAM_SPLIT_CAP_ZONE
    )
}

export async function fetchTeamComparison(
    runnerTeamCapId: string,
    referenceTeamCapId: string,
    signal?: AbortSignal,
): Promise<TeamComparison | null> {
    try {
        const query = comparisonQuery(runnerTeamCapId, referenceTeamCapId)
        const res = await apiRequest(`/ghosts/compare/team?${query}`, { signal })
        if (res.status !== 200) return null
        const json = await res.json()
        if (!json || json.success !== true || !isTeamComparison(json.data)) return null
        return json.data
    } catch {
        return null
    }
}

export async function fetchCapCheckpoints(
    accessToken: string, capId: string, signal?: AbortSignal,
): Promise<{ checkpoints: CapCheckpoint[]; cap_time_seconds: number; alias: string | null; team: number | null } | null> {
    const detail = await fetchCapDetail(accessToken, capId, signal)
    if (!detail) return null
    return {
        checkpoints: detail.checkpoints,
        cap_time_seconds: detail.cap.cap_time_seconds,
        alias: detail.cap.alias ?? null,
        team: detail.cap.team ?? null,
    }
}

export async function fetchRecordsCount(accessToken: string, addedSince?: string): Promise<number> {
    try {
        const addedSinceParam = addedSince ? `&added_since=${encodeURIComponent(addedSince)}` : ''
        const response = await fetch(`${API_BASE_URL}/v2/world_records/?count=true${addedSinceParam}`, {
            headers: bearerHeaders(accessToken)
        })

        if (!response.ok) {
            throw new Error(`Failed to fetch records count: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (json.success && json.data) {
            return asNum(json.data.count)
        }

        throw new Error('Invalid response format from server')
    } catch (error) {
        console.error('Error fetching records count:', error)
        throw error
    }
}

export async function fetchTitles(accessToken: string, limit: number, offset: number, userId?: string | number): Promise<AssignedTitleV2[]> {
    try {
        const userParam = userId ? `&user=${userId}` : ''
        const response = await fetch(`${API_BASE_URL}/v2/titles/?limit=${limit}&offset=${offset}${userParam}`, {
            headers: bearerHeaders(accessToken)
        })

        if (!response.ok) {
            throw new Error(`Failed to fetch titles: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (json.success) {
            return (json.data || []) as AssignedTitleV2[]
        }

        throw new Error(json.error || 'Invalid response format from server')
    } catch (error) {
        console.error('Error fetching titles:', error)
        throw error
    }
}

export async function fetchTitlesCount(accessToken: string, userId?: number): Promise<number> {
    try {
        const userParam = userId ? `&user=${userId}` : ''
        const response = await fetch(`${API_BASE_URL}/v2/titles/?count=true${userParam}`, {
            headers: bearerHeaders(accessToken)
        })

        if (!response.ok) {
            throw new Error(`Failed to fetch titles count: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (json.success && json.data) {
            return json.data.count as number
        }

        throw new Error('Invalid response format from server')
    } catch (error) {
        console.error('Error fetching titles count:', error)
        return 0
    }
}

export async function fetchRecentPlaytime(accessToken: string, limit: number, offset: number): Promise<Playtime[]> {
    try {
        const response = await fetch(`${API_BASE_URL}/playtime/?limit=${limit}&offset=${offset}&order=desc`, {
            headers: bearerHeaders(accessToken)
        })

        if (!response.ok) {
            throw new Error(`Failed to fetch playtime: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (Array.isArray(json)) {
            return json as Playtime[]
        }

        throw new Error('Invalid response format from server')
    } catch (error) {
        console.error('Error fetching playtime:', error)
        throw error
    }
}

export async function fetchPlaytimeForMap(accessToken: string, mapName: string): Promise<Playtime[]> {
    try {
        const response = await fetch(`${API_BASE_URL}/playtime/?map=${encodeURIComponent(mapName)}`, {
            headers: bearerHeaders(accessToken)
        })
        if (!response.ok) return []
        const json = await response.json()
        if (Array.isArray(json)) return json as Playtime[]
        if (json?.success && Array.isArray(json.data)) return json.data as Playtime[]
        return []
    } catch (error) {
        console.error('Error fetching playtime for map:', error)
        return []
    }
}

export async function fetchMapsFuzzy(accessToken: string, partialName: string, limit?: number, signal?: AbortSignal): Promise<Map[]> {
    try {
        const usp = new URLSearchParams({ active: 'true' })
        if (limit !== undefined) usp.set('limit', String(limit))
        const response = await fetch(`${API_BASE_URL}/maps/fuzzy/${encodeURIComponent(partialName)}?${usp.toString()}`, {
            headers: bearerHeaders(accessToken),
            signal,
        })

        if (!response.ok) {
            throw new Error(`Failed to fetch fuzzy maps: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (json.success && json.data) {
            return json.data as Map[]
        }

        throw new Error('Invalid response format from server')
    } catch (error) {
        if ((error as { name?: string })?.name === 'AbortError') throw error
        console.error('Error fetching fuzzy maps:', error)
        return []
    }
}

export async function fetchAllMapReviews(accessToken: string): Promise<MapReview[]> {
    try {
        const response = await fetch(`${API_BASE_URL}/map_reviews/?columns=aesthetics,learning,luck,overall,map_name,user`, {
            headers: bearerHeaders(accessToken)
        })

        if (!response.ok) {
            throw new Error(`Failed to fetch map reviews: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (json.success && json.data) {
            return json.data as MapReview[]
        }

        throw new Error('Invalid response format from server')
    } catch (error) {
        console.error('Error fetching all map reviews:', error)
        return []
    }
}

export async function fetchMapReviews(accessToken: string, mapName: string): Promise<MapReview[]> {
    try {
        const response = await fetch(`${API_BASE_URL}/map_reviews/?map_name=${encodeURIComponent(mapName)}`, {
            headers: bearerHeaders(accessToken)
        })

        if (!response.ok) {
            // It's possible there are no reviews, so generic errors might be expected.
            // But we should throw if it's a real error.
            // The backend returns empty list if no reviews usually, unless error.
            throw new Error(`Failed to fetch map reviews: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (json.success && json.data) {
            return json.data as MapReview[]
        }

        throw new Error('Invalid response format from server')
    } catch (error) {
        console.error('Error fetching map reviews:', error)
        return []
    }
}

export interface SummaryTeamMember {
    userId: string | null
    alias: string
    activeTitle: ActiveTitle | null
}

export interface SummaryWorldRecord {
    id: string
    mapName: string
    userId: string | null
    alias: string | null
    activeTitle?: ActiveTitle | null
    time: number
    added: string | null
    timeAgo: string
    members?: SummaryTeamMember[] | null
}

export interface SummaryNewMap {
    name: string
    author: string
    difficulty: number
    tags?: string | null
    added: string | null
    timeAgo: string
}

export interface Summary {
    global: {
        newMaps: number
        newRecords: number
    }
    achievements: {
        id: string
        mapName: string
        author: string
        difficulty: number
        time: number
        medal: string
        timeAgo: string
        verified: boolean
        isTeam?: boolean
        teamCapId?: string | null
        teamMembers?: SummaryTeamMember[] | null
    }[]
    recentWorldRecords?: SummaryWorldRecord[]
    newMaps?: SummaryNewMap[]
    latestPatch?: {
        tag: string
        channel: string
        added: string
        release_notes_url: string
    } | null
}

export interface SummaryCap {
    id: string
    mapName: string
    author: string
    difficulty: number
    time: number
    medal: string
    added: string
    verified: boolean
    isTeam?: boolean
    teamMembers?: SummaryTeamMember[] | null
    teamCapId?: string | null
}

export async function fetchSummary(accessToken: string): Promise<Summary> {
    const response = await fetch(`${API_BASE_URL}/v2/summary/`, {
        headers: bearerHeaders(accessToken)
    })
    if (!response.ok) throw new Error('Failed to fetch summary')
    const json = await response.json()
    const data = json?.data && typeof json.data === 'object' ? json.data : {}
    return {
        ...data,
        global: {
            newMaps: asNum(data.global?.newMaps),
            newRecords: asNum(data.global?.newRecords),
        },
        achievements: asArray(data.achievements),
        recentWorldRecords: asArray(data.recentWorldRecords),
        newMaps: asArray(data.newMaps),
        latestPatch: data.latestPatch ?? null,
    }
}

export interface HotMap {
    name: string
    author?: string
    difficulty?: number
    ingameSeconds: number
    spectateSeconds: number
    players: number
}

export async function fetchHotMaps(accessToken: string): Promise<HotMap[]> {
    const response = await fetch(`${API_BASE_URL}/v2/summary/hot_maps`, {
        headers: bearerHeaders(accessToken)
    })
    if (!response.ok) throw new Error('Failed to fetch hot maps')
    const json = await response.json()
    return Array.isArray(json.data) ? json.data : []
}

export interface PendingReview {
    id: string
    mapName: string
    timeAgo: string
}

export interface PendingReviewsPage {
    total: number
    items: PendingReview[]
}

export async function fetchPendingReviews(
    accessToken: string,
    limit = 10,
    offset = 0,
): Promise<PendingReviewsPage> {
    const response = await fetch(
        `${API_BASE_URL}/v2/summary/pending_reviews?limit=${limit}&offset=${offset}`,
        { headers: bearerHeaders(accessToken) },
    )
    if (!response.ok) throw new Error('Failed to fetch pending reviews')
    const json = await response.json()
    return { total: asNum(json.data?.total), items: asArray(json.data?.items) }
}

export async function fetchSummaryCaps(accessToken: string, limit = 50, offset = 0): Promise<SummaryCap[]> {
    const response = await fetch(`${API_BASE_URL}/v2/summary/caps?limit=${limit}&offset=${offset}`, {
        headers: bearerHeaders(accessToken)
    })
    if (!response.ok) throw new Error('Failed to fetch summary caps')
    const json = await response.json()
    return asArray(json.data)
}

export async function submitSummaryReview(accessToken: string, review: {
    map_name: string
    aesthetics: number
    learning: number
    luck: number
    difficulty: number
    overall: number
}) {
    const response = await fetch(`${API_BASE_URL}/v2/summary/map_reviews`, {
        method: 'POST',
        headers: {
            ...bearerHeaders(accessToken),
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(review)
    })
    if (!response.ok) throw new Error('Failed to submit review')
    const json = await response.json()
    return json.data
}

export interface UserFavoriteMap {
    user: number
    map_name: string
    created_at: string
}

export async function fetchUserFavorites(accessToken: string, userId?: string | number): Promise<string[]> {
    try {
        const url = userId !== undefined && userId !== null && userId !== ''
            ? `${API_BASE_URL}/user_favorite_maps/?user=${encodeURIComponent(String(userId))}`
            : `${API_BASE_URL}/user_favorite_maps/`
        const response = await fetch(url, {
            headers: bearerHeaders(accessToken)
        })
        if (!response.ok) {
            throw new Error(`Failed to fetch favorites: ${response.statusText} (${response.status})`)
        }
        const json = await response.json()
        if (json.success && Array.isArray(json.data)) {
            return (json.data as UserFavoriteMap[]).map((row) => row.map_name)
        }
        return []
    } catch (error) {
        console.error('Error fetching favorites:', error)
        return []
    }
}

export async function addFavoriteMap(accessToken: string, mapName: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/user_favorite_maps/`, {
        method: 'POST',
        headers: {
            ...bearerHeaders(accessToken),
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ map_name: mapName })
    })
    if (!response.ok) {
        throw new Error(`Failed to add favorite: ${response.statusText} (${response.status})`)
    }
}

export async function removeFavoriteMap(accessToken: string, mapName: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/user_favorite_maps/${encodeURIComponent(mapName)}`, {
        method: 'DELETE',
        headers: bearerHeaders(accessToken)
    })
    if (!response.ok) {
        throw new Error(`Failed to remove favorite: ${response.statusText} (${response.status})`)
    }
}

export async function replaceFavoriteMaps(accessToken: string, mapNames: string[]): Promise<string[]> {
    const response = await fetch(`${API_BASE_URL}/user_favorite_maps/replace`, {
        method: 'PUT',
        headers: {
            ...bearerHeaders(accessToken),
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ map_names: mapNames })
    })
    if (!response.ok) {
        throw new Error(`Failed to replace favorites: ${response.statusText} (${response.status})`)
    }
    const json = await response.json()
    if (json.success && Array.isArray(json.data)) {
        return (json.data as UserFavoriteMap[]).map((row) => row.map_name)
    }
    return []
}

export interface UserFavoriteServer {
    user: string
    server_id: string
    created_at: string
}

export async function fetchUserFavoriteServers(accessToken: string, userId?: string | number): Promise<string[]> {
    const url = userId !== undefined && userId !== null && userId !== ''
        ? `${API_BASE_URL}/user_favorite_servers/?user=${encodeURIComponent(String(userId))}`
        : `${API_BASE_URL}/user_favorite_servers/`
    const response = await fetch(url, {
        headers: bearerHeaders(accessToken)
    })
    if (!response.ok) {
        throw new Error(`Failed to fetch server favorites: ${response.statusText} (${response.status})`)
    }
    const json = await response.json()
    if (json.success && Array.isArray(json.data)) {
        return (json.data as UserFavoriteServer[]).map((row) => row.server_id)
    }
    return []
}

export async function addFavoriteServer(accessToken: string, serverId: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/user_favorite_servers/`, {
        method: 'POST',
        headers: {
            ...bearerHeaders(accessToken),
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ server_id: serverId })
    })
    if (!response.ok) {
        throw new Error(`Failed to add server favorite: ${response.statusText} (${response.status})`)
    }
}

export async function removeFavoriteServer(accessToken: string, serverId: string): Promise<void> {
    const response = await fetch(`${API_BASE_URL}/user_favorite_servers/${encodeURIComponent(serverId)}`, {
        method: 'DELETE',
        headers: bearerHeaders(accessToken)
    })
    if (!response.ok) {
        throw new Error(`Failed to remove server favorite: ${response.statusText} (${response.status})`)
    }
}

export interface UserSummaryProfile {
    id: string
    alias: string | null
    registered_at: string | null
    twitch_url: string | null
    flag: string | null
    utbt_role: number
    active_title: ActiveTitle | null
    active_ban: { reason?: string; end?: string; start?: string; active?: boolean } | null
}

export interface UserSummaryMedals {
    user_id: string
    world_records: number
    champion_medals: number
    gold_medals: number
    silver_medals: number
    bronze_medals: number
    certified_caps: number
    points: number
    rank: number
}

export interface UserSummaryCounts {
    total_caps: number
    verified_caps: number
    disallowed_caps: number
    certified_caps: number
    unique_maps: number
    uncapped_maps: number
    total_playtime_seconds: number
    spectator_playtime_seconds: number
    map_review_count: number
    wr_count: number
    favorite_count: number
}

export interface UserSummaryRecentWr {
    cap_id: string | null
    mapName: string
    time: number
    added: string | null
}

export interface UserSummaryCapItAll {
    rank: number | null
    team_caps: number
}

export interface UserSummaryRush {
    rating: number
    rank: number | null
    maps_counted: number
}

export interface UserSummary {
    profile: UserSummaryProfile
    medals: UserSummaryMedals
    counts: UserSummaryCounts
    capItAll: UserSummaryCapItAll | null
    rush?: UserSummaryRush | null
    recentCaps: SummaryCap[]
    recentWrs: UserSummaryRecentWr[]
}

function normaliseActiveTitle(raw: any): ActiveTitle | null {
    if (!raw || typeof raw !== 'object') return null
    if (!raw.name) return null
    return {
        name: raw.name,
        rarity: raw.rarity,
        color_r: raw.color_r ?? 255,
        color_g: raw.color_g ?? 255,
        color_b: raw.color_b ?? 255,
    }
}

function normaliseUserSummaryMedals(raw: any, userId: string | number): UserSummaryMedals {
    const medals = raw && typeof raw === 'object' ? raw : {}
    return {
        user_id: medals.user_id != null ? String(medals.user_id) : String(userId),
        world_records: asNum(medals.world_records),
        champion_medals: asNum(medals.champion_medals),
        gold_medals: asNum(medals.gold_medals),
        silver_medals: asNum(medals.silver_medals),
        bronze_medals: asNum(medals.bronze_medals),
        certified_caps: asNum(medals.certified_caps),
        points: asNum(medals.points),
        rank: asNum(medals.rank),
    }
}

function normaliseUserSummaryCounts(raw: any): UserSummaryCounts {
    const counts = raw && typeof raw === 'object' ? raw : {}
    return {
        total_caps: asNum(counts.total_caps),
        verified_caps: asNum(counts.verified_caps),
        disallowed_caps: asNum(counts.disallowed_caps),
        certified_caps: asNum(counts.certified_caps),
        unique_maps: asNum(counts.unique_maps),
        uncapped_maps: asNum(counts.uncapped_maps),
        total_playtime_seconds: asNum(counts.total_playtime_seconds),
        spectator_playtime_seconds: asNum(counts.spectator_playtime_seconds),
        map_review_count: asNum(counts.map_review_count),
        wr_count: asNum(counts.wr_count),
        favorite_count: asNum(counts.favorite_count),
    }
}

function normaliseUserSummaryCapItAll(raw: unknown): UserSummaryCapItAll | null {
    const capItAll = asNonEmptyObj<UserSummaryCapItAll>(raw)
    if (!capItAll) return null
    const { rank, team_caps } = capItAll
    const rankValid = rank === null || (Number.isSafeInteger(rank) && rank > 0)
    const teamCapsValid = Number.isSafeInteger(team_caps) && team_caps >= 0
    return rankValid && teamCapsValid ? { rank, team_caps } : null
}

function normaliseUserSummaryRush(raw: unknown): UserSummaryRush | null {
    const rush = asNonEmptyObj<UserSummaryRush>(raw)
    return rush && { rating: asNum(rush.rating), rank: asNumOrNull(rush.rank), maps_counted: asNum(rush.maps_counted) }
}

export async function fetchUserSummary(accessToken: string, userId: string | number): Promise<UserSummary> {
    const response = await fetch(`${API_BASE_URL}/v2/summary/user/${encodeURIComponent(String(userId))}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) {
        throw new Error(`Failed to fetch user summary: ${response.statusText} (${response.status})`)
    }
    const json = await response.json()
    if (!json.success || !json.data) {
        throw new Error('Invalid response format from server')
    }
    const data = json.data
    const profile = data.profile ?? {}
    const activeBan = asNonEmptyObj<UserSummaryProfile['active_ban'] & object>(profile.active_ban)
    const normalisedProfile: UserSummaryProfile = {
        id: profile.id != null ? String(profile.id) : String(userId),
        alias: profile.alias ?? null,
        registered_at: profile.registered_at ?? null,
        twitch_url: profile.twitch_url ?? null,
        flag: profile.flag ?? null,
        utbt_role: typeof profile.utbt_role === 'number' ? profile.utbt_role : 0,
        active_title: normaliseActiveTitle(profile.active_title),
        active_ban: activeBan,
    }
    return {
        profile: normalisedProfile,
        medals: normaliseUserSummaryMedals(data.medals, userId),
        counts: normaliseUserSummaryCounts(data.counts),
        capItAll: normaliseUserSummaryCapItAll(data.capItAll),
        rush: normaliseUserSummaryRush(data.rush),
        recentCaps: asArray(data.recentCaps),
        recentWrs: asArray(data.recentWrs),
    }
}

export interface AchievementTitle {
    id: number
    name: string
    rarity: number
    color_r: number
    color_g: number
    color_b: number
}

export type AchievementCategory = 'general' | 'solo' | 'team' | 'mapper' | 'mastery' | 'event'

export type AchievementEventState = 'upcoming' | 'live' | 'ended'

export interface AchievementEvent {
    key: string
    name: string
    opens_at: string | null // ISO with a +00:00 offset; read with parseApiInstant
    closes_at: string | null
    finalised_at: string | null
    state: AchievementEventState
}

export interface AchievementTier {
    index?: number
    level: number
    threshold: number
    dynamic?: boolean
    is_all?: boolean
    grants_title_id: number | null
    title?: AchievementTitle | null
    unlocked_at?: string | null
}

export interface AchievementDefinition {
    code: string
    name: string
    description: string
    metric: string
    icon: string
    goal: string            // requirement phrasing with {n} placeholder, e.g. "Reach {n} hours played"
    goal_all?: string | null // phrasing for an "all" tier, e.g. "Cap every map"
    unit?: string           // short noun for the "N <unit> to go" countdown, e.g. "hours"
    team?: boolean
    category?: AchievementCategory
    event?: AchievementEvent | null // limited-time achievements only
    unlocks_mid_event?: boolean
    tiers: AchievementTier[]
}

export interface AchievementProgress {
    code: string
    current_value: number
    current_tier: number
    current_level: number
    next_threshold: number | null
    max_threshold: number
    percent_to_next: number
    unlocked: boolean
    maxed: boolean
    unlocked_tiers: AchievementTier[]
    current?: {
        value: number
        label: string
        extra?: { value: number; label: string } | null
    } | null
}

export interface MyAchievements {
    items: AchievementProgress[]
}

export async function fetchAchievementDefinitions(accessToken: string): Promise<AchievementDefinition[]> {
    const response = await fetch(`${API_BASE_URL}/v2/achievements/definitions`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return []
    const json = await response.json()
    if (json?.success && Array.isArray(json.data?.achievements)) {
        return (json.data.achievements as any[]).map(def => ({
            ...def,
            tiers: asArray(def.tiers),
        })) as AchievementDefinition[]
    }
    return []
}

export async function fetchMyAchievements(accessToken: string): Promise<MyAchievements> {
    const response = await fetch(`${API_BASE_URL}/v2/achievements/me`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return { items: [] }
    const json = await response.json()
    if (json?.success && json.data && Array.isArray(json.data.items)) return json.data as MyAchievements
    return { items: [] }
}

// Another player's achievements (read-only; never stamps unlocks or grants titles).
export async function fetchUserAchievements(accessToken: string, userId: string | number): Promise<MyAchievements> {
    const response = await fetch(`${API_BASE_URL}/v2/achievements/user/${encodeURIComponent(String(userId))}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return { items: [] }
    const json = await response.json()
    if (json?.success && json.data && Array.isArray(json.data.items)) return json.data as MyAchievements
    return { items: [] }
}

export interface UserCapRow {
    id: string
    mapName: string
    author: string
    difficulty: number
    time: number
    medal: string
    added: string | null
    timeAgo?: string
    verified: boolean
    disallowed: boolean
    disallowed_at?: string | null
    disallow_reason?: string | null
    cap_type: number
    isTeam: boolean
    teamMembers: SummaryTeamMember[] | null
    teamCapId: string | null
}

export interface UserCapsPage {
    total: number
    items: UserCapRow[]
}

export type CapFilter = 'all' | 'verified' | 'certified' | 'casual' | 'disallowed'

export interface UserPersonalBestRow {
    id: string
    mapName: string
    author: string
    difficulty: number
    time: number
    medal: string
    added: string | null
    verified: boolean
    cap_type: number
    isTeam: boolean
    teamMembers: SummaryTeamMember[] | null
    teamCapId: string | null
}

export interface UserPersonalBestsPage {
    total: number
    items: UserPersonalBestRow[]
}

export interface PersonalBestsParams {
    limit?: number
    offset?: number
    mapFuzzy?: string
    capFilter?: CapFilter
    favoritesOnly?: boolean
    sort?: 'added' | 'time' | 'map'
    order?: 'asc' | 'desc'
}

export async function fetchPersonalBestsForUser(
    accessToken: string,
    userId: string | number,
    params: PersonalBestsParams = {},
): Promise<UserPersonalBestsPage> {
    const usp = new URLSearchParams({
        limit: String(params.limit ?? 25),
        offset: String(params.offset ?? 0),
    })
    if (params.mapFuzzy) usp.set('map_fuzzy', params.mapFuzzy)
    if (params.capFilter && params.capFilter !== 'all') usp.set('cap_filter', params.capFilter)
    if (params.favoritesOnly) usp.set('favorites_only', 'true')
    if (params.sort) usp.set('sort', params.sort)
    if (params.order) usp.set('order', params.order)
    const response = await fetch(`${API_BASE_URL}/v2/summary/user/${encodeURIComponent(String(userId))}/personal_bests?${usp.toString()}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return { total: 0, items: [] }
    const json = await response.json()
    if (json?.success && json.data && Array.isArray(json.data.items)) return json.data as UserPersonalBestsPage
    return { total: 0, items: [] }
}

export interface UserCapsParams {
    limit?: number
    offset?: number
    mapFuzzy?: string
    capFilter?: CapFilter
    favoritesOnly?: boolean
    sort?: 'added' | 'time' | 'map' | 'disallowed_at'
    order?: 'asc' | 'desc'
}

export async function fetchCapsForUser(
    accessToken: string,
    userId: string | number,
    params: UserCapsParams = {},
): Promise<UserCapsPage> {
    const usp = new URLSearchParams({
        limit: String(params.limit ?? 25),
        offset: String(params.offset ?? 0),
    })
    if (params.mapFuzzy) usp.set('map_fuzzy', params.mapFuzzy)
    if (params.capFilter && params.capFilter !== 'all') usp.set('cap_filter', params.capFilter)
    if (params.favoritesOnly) usp.set('favorites_only', 'true')
    if (params.sort) usp.set('sort', params.sort)
    if (params.order) usp.set('order', params.order)
    const response = await fetch(`${API_BASE_URL}/v2/summary/user/${encodeURIComponent(String(userId))}/caps?${usp.toString()}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return { total: 0, items: [] }
    const json = await response.json()
    if (json?.success && json.data && Array.isArray(json.data.items)) return json.data as UserCapsPage
    return { total: 0, items: [] }
}

export async function fetchCapsCountForUser(
    accessToken: string,
    userId: string | number,
    extra: { verified?: boolean } = {},
): Promise<number> {
    const usp = new URLSearchParams({ user: String(userId) })
    if (extra.verified !== undefined) usp.set('verified', String(extra.verified))
    const response = await fetch(`${API_BASE_URL}/caps/count/?${usp.toString()}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return 0
    const json = await response.json()
    if (json?.success && json.data && typeof json.data.count === 'number') return json.data.count
    return 0
}

export interface UserWorldRecordsParams {
    limit?: number
    offset?: number
    sort?: 'asc' | 'desc'
    sortBy?: 'added' | 'time' | 'map'
    mapFuzzy?: string
}

export async function fetchUserWorldRecords(
    accessToken: string,
    userId: string | number,
    params: UserWorldRecordsParams = {},
): Promise<Record[]> {
    const usp = new URLSearchParams({
        user: String(userId),
        limit: String(params.limit ?? 25),
        offset: String(params.offset ?? 0),
        sort: params.sort ?? 'desc',
    })
    if (params.sortBy) usp.set('sort_by', params.sortBy)
    if (params.mapFuzzy) usp.set('map', params.mapFuzzy)
    const response = await fetch(`${API_BASE_URL}/v2/world_records/?${usp.toString()}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return []
    const json = await response.json()
    if (json?.success && Array.isArray(json.data)) return json.data as Record[]
    return []
}

export async function fetchUserWorldRecordsCount(
    accessToken: string,
    userId: string | number,
): Promise<number> {
    const usp = new URLSearchParams({ user: String(userId), count: 'true' })
    const response = await fetch(`${API_BASE_URL}/v2/world_records/?${usp.toString()}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return 0
    const json = await response.json()
    if (json?.success && json.data && typeof json.data.count === 'number') return json.data.count
    return 0
}

export interface PlaytimeByMapRow {
    map: string
    total_seconds: number
    sessions: number
    last_played: string | null
}

export interface PlaytimeByMapPage {
    total: number
    items: PlaytimeByMapRow[]
}

export interface PlaytimeByMapParams {
    limit?: number
    offset?: number
    includeSpectator?: boolean
    mapFuzzy?: string
    favoritesOnly?: boolean
    sort?: 'hours' | 'sessions' | 'last_played' | 'map'
    order?: 'asc' | 'desc'
}

export async function fetchPlaytimeByMap(
    accessToken: string,
    userId: string | number,
    params: PlaytimeByMapParams = {},
): Promise<PlaytimeByMapPage> {
    const usp = new URLSearchParams({
        limit: String(params.limit ?? 25),
        offset: String(params.offset ?? 0),
    })
    if (params.includeSpectator) usp.set('include_spectator', 'true')
    if (params.mapFuzzy) usp.set('map_fuzzy', params.mapFuzzy)
    if (params.favoritesOnly) usp.set('favorites_only', 'true')
    if (params.sort) usp.set('sort', params.sort)
    if (params.order) usp.set('order', params.order)
    const response = await fetch(`${API_BASE_URL}/playtime/by_map/${encodeURIComponent(String(userId))}?${usp.toString()}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return { total: 0, items: [] }
    const json = await response.json()
    if (json?.success && json.data && Array.isArray(json.data.items)) {
        return json.data as PlaytimeByMapPage
    }
    return { total: 0, items: [] }
}

export interface UncappedMapsParams {
    limit?: number
    offset?: number
    mapFuzzy?: string
    sort?: 'name' | 'difficulty' | 'added'
    order?: 'asc' | 'desc'
    difficultyMin?: number
    difficultyMax?: number
}

export async function fetchUncappedMaps(
    accessToken: string,
    userId: string | number,
    params: UncappedMapsParams = {},
): Promise<Map[]> {
    const usp = new URLSearchParams({
        limit: String(params.limit ?? 25),
        offset: String(params.offset ?? 0),
    })
    if (params.mapFuzzy) usp.set('map_fuzzy', params.mapFuzzy)
    if (params.sort) usp.set('sort', params.sort)
    if (params.order) usp.set('order', params.order)
    if (params.difficultyMin !== undefined) usp.set('difficulty_min', String(params.difficultyMin))
    if (params.difficultyMax !== undefined) usp.set('difficulty_max', String(params.difficultyMax))
    const response = await fetch(`${API_BASE_URL}/caps/uncapped/${encodeURIComponent(String(userId))}?${usp.toString()}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return []
    const json = await response.json()
    if (json?.success && Array.isArray(json.data)) return json.data as Map[]
    return []
}

export async function fetchUncappedMapsCount(
    accessToken: string,
    userId: string | number,
): Promise<number> {
    const usp = new URLSearchParams({ count: 'true' })
    const response = await fetch(`${API_BASE_URL}/caps/uncapped/${encodeURIComponent(String(userId))}?${usp.toString()}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return 0
    const json = await response.json()
    if (json?.success && json.data && typeof json.data.count === 'number') return json.data.count
    return 0
}

export async function fetchMapReviewsByUser(
    accessToken: string,
    userId: string | number,
): Promise<MapReview[]> {
    const response = await fetch(`${API_BASE_URL}/map_reviews/?user=${encodeURIComponent(String(userId))}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return []
    const json = await response.json()
    if (json?.success && Array.isArray(json.data)) return json.data as MapReview[]
    if (Array.isArray(json)) return json as MapReview[]
    return []
}

export interface UserActivityBucket {
    week: string
    caps: number
    hours: number
}

export async function fetchUserActivity(
    accessToken: string,
    userId: string | number,
): Promise<UserActivityBucket[]> {
    const response = await fetch(`${API_BASE_URL}/v2/summary/user/${encodeURIComponent(String(userId))}/activity`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return []
    const json = await response.json()
    if (json?.success && json.data && Array.isArray(json.data.items)) {
        return json.data.items as UserActivityBucket[]
    }
    return []
}

export async function fetchPlaytimeForUser(
    accessToken: string,
    userId: string | number,
    { limit = 500 }: { limit?: number } = {},
): Promise<Playtime[]> {
    const response = await fetch(`${API_BASE_URL}/playtime/?user=${encodeURIComponent(String(userId))}&limit=${limit}&order=desc`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) return []
    const json = await response.json()
    if (Array.isArray(json)) return json as Playtime[]
    if (json?.success && Array.isArray(json.data)) return json.data as Playtime[]
    return []
}

export async function assignTitle(accessToken: string, titleId?: string | null): Promise<void> {
    try {
        const response = await fetch(`${API_BASE_URL}/v2/titles/assign`, {
            method: 'POST',
            headers: {
                ...bearerHeaders(accessToken),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ title_id: titleId ?? null })
        })

        if (!response.ok) {
            throw new Error(`Failed to assign title: ${response.statusText} (${response.status})`)
        }

        const json = await response.json()
        if (!json.success) {
            throw new Error(json.reason || 'Failed to assign title')
        }
    } catch (error) {
        console.error('Error assigning title:', error)
        throw error
    }
}

export interface PlayerListRow {
    id: string
    alias: string | null
    registered_at: string | null
    utbt_role: number
    active_title: ActiveTitle | null
    banned: boolean
    ban_reason: string | null
    ban_expires: string | null
    rank: number
    points: number
    world_records: number
    champion_medals: number
    gold_medals: number
    silver_medals: number
    bronze_medals: number
    certified_caps: number
    rush_rank?: number | null
    rush_rating?: number | null
}

export type PlayerSortField =
    | 'rush_rank' | 'rush_rating'
    | 'rank' | 'points' | 'alias' | 'registered_at'
    | 'world_records' | 'champion_medals' | 'gold_medals'
    | 'silver_medals' | 'bronze_medals' | 'certified_caps'

export interface PlayerListParams {
    search?: string
    sort?: PlayerSortField
    order?: 'asc' | 'desc'
    limit?: number
    offset?: number
}

function buildPlayerQuery(params: PlayerListParams): string {
    const usp = new URLSearchParams()
    if (params.search) usp.set('search', params.search)
    if (params.sort) usp.set('sort', params.sort)
    if (params.order) usp.set('order', params.order)
    if (params.limit !== undefined) usp.set('limit', String(params.limit))
    if (params.offset !== undefined) usp.set('offset', String(params.offset))
    return usp.toString()
}

export async function fetchPlayers(accessToken: string, params: PlayerListParams = {}): Promise<PlayerListRow[]> {
    const qs = buildPlayerQuery(params)
    const response = await fetch(`${API_BASE_URL}/v2/players/?${qs}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) {
        throw new Error(`Failed to fetch players: ${response.statusText} (${response.status})`)
    }
    const json = await response.json()
    if (json.success) {
        return asArray<any>(json.data).map(row => ({
            ...row,
            id: String(row.id),
            active_title: normaliseActiveTitle(row.active_title),
            rank: asNum(row.rank),
            points: asNum(row.points),
            world_records: asNum(row.world_records),
            champion_medals: asNum(row.champion_medals),
            gold_medals: asNum(row.gold_medals),
            silver_medals: asNum(row.silver_medals),
            bronze_medals: asNum(row.bronze_medals),
            certified_caps: asNum(row.certified_caps),
            rush_rank: row.rush_rank === undefined ? undefined : asNumOrNull(row.rush_rank),
            rush_rating: row.rush_rating === undefined ? undefined : asNumOrNull(row.rush_rating),
        })) as PlayerListRow[]
    }
    throw new Error('Invalid response format from server')
}

export async function fetchPlayersCount(
    accessToken: string,
    params: Pick<PlayerListParams, 'search'> = {},
): Promise<number> {
    const usp = new URLSearchParams()
    if (params.search) usp.set('search', params.search)
    const response = await fetch(`${API_BASE_URL}/v2/players/count/?${usp.toString()}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) {
        throw new Error(`Failed to fetch players count: ${response.statusText} (${response.status})`)
    }
    const json = await response.json()
    if (json.success && json.data) {
        return asNum(json.data.count)
    }
    throw new Error('Invalid response format from server')
}

export interface CapItAllRow {
    user_id: string
    alias: string | null
    active_title: ActiveTitle | null
    rank: number
    certified_caps: number
    certified_percentage: number
    non_certified_caps: number
    non_certified_percentage: number
    team_caps: number
    team_percentage: number
    total_caps: number
    total_percentage: number
}

export interface CapItAllParams {
    search?: string
    limit?: number
    offset?: number
}

export interface CapItAllLeaderboardPage {
    mapCount: number
    total: number
    items: CapItAllRow[]
}

function normaliseCapItAllRows(raw: any): CapItAllRow[] {
    if (!Array.isArray(raw)) return []
    return raw.map(row => ({
        user_id: String(row.user_id),
        alias: row.alias ?? null,
        active_title: normaliseActiveTitle(row.active_title),
        rank: Number(row.rank) || 0,
        certified_caps: Number(row.certified_caps) || 0,
        certified_percentage: Number(row.certified_percentage) || 0,
        non_certified_caps: Number(row.non_certified_caps) || 0,
        non_certified_percentage: Number(row.non_certified_percentage) || 0,
        team_caps: Number(row.team_caps) || 0,
        team_percentage: Number(row.team_percentage) || 0,
        total_caps: Number(row.total_caps) || 0,
        total_percentage: Number(row.total_percentage) || 0,
    }))
}

export async function fetchCapItAllLeaderboard(
    accessToken: string,
    params: CapItAllParams = {},
): Promise<CapItAllLeaderboardPage> {
    const usp = new URLSearchParams()
    if (params.search) usp.set('search', params.search)
    if (params.limit !== undefined) usp.set('limit', String(params.limit))
    if (params.offset !== undefined) usp.set('offset', String(params.offset))
    const response = await fetch(`${API_BASE_URL}/v2/leaderboards/cap_it_all?${usp.toString()}`, {
        headers: bearerHeaders(accessToken),
    })
    if (!response.ok) {
        throw new Error(`Failed to fetch leaderboard: ${response.statusText} (${response.status})`)
    }
    const json = await response.json()
    if (json.success && json.data) {
        return {
            mapCount: Number(json.data.map_count) || 0,
            total: Number(json.data.total) || 0,
            items: normaliseCapItAllRows(json.data.items),
        }
    }
    throw new Error('Invalid response format from server')
}

export const RUSH_KINDS = ['month', 'rising', 'year'] as const

export type RushKind = (typeof RUSH_KINDS)[number]

export type RushPeriodKind = 'month' | 'year'

export type RushRace = 'score' | 'rising'

export const RUSH_PERIOD_STATES = ['open', 'provisional', 'final'] as const

export type RushPeriodState = (typeof RUSH_PERIOD_STATES)[number]

export const RUSH_PERIOD_ERROR_CODES = ['rush_period_not_found', 'rush_race_not_available'] as const

export type RushPeriodErrorCode = (typeof RUSH_PERIOD_ERROR_CODES)[number]

export interface RushTitle extends ActiveTitle {
    id: string
}

export interface RushPlayer {
    user_id: string
    alias: string | null
    active_title: ActiveTitle | null
}

export interface RushRatingRow extends RushPlayer {
    rank: number
    rating: number
    maps_counted: number
}

export interface RushScoreRow extends RushPlayer {
    rank: number
    score: number
    maps_counted: number
}

export interface RushRisingRow extends RushPlayer {
    rank: number
    gained: number
    rating_start: number
    rating_end: number
}

export interface RushRatings {
    calculated_at: string | null
    total: number
    rows: RushRatingRow[]
    me: RushRatingRow | null
}

interface RushPeriodBase<Race extends RushRace, Row> {
    key: string
    race: Race
    state: RushPeriodState
    starts_at: string
    ends_at: string
    awards_at: string
    calculated_at: string | null
    total: number
    rows: Row[]
    me: Row | null
}

export interface RushScorePeriod extends RushPeriodBase<'score', RushScoreRow> {
    kind: RushPeriodKind
}

export interface RushRisingPeriod extends RushPeriodBase<'rising', RushRisingRow> {
    kind: 'month'
}

export interface RushPeriodByRace {
    score: RushScorePeriod
    rising: RushRisingPeriod
}

export interface RushPeriodWinner extends RushPlayer {
    kind: RushKind
    value: number
    maps_counted: number | null
}

export interface RushProvisionalWinner extends RushPeriodWinner {
    period: string
}

export interface RushHolder extends RushProvisionalWinner {
    awarded_at: string
    title: RushTitle
}

export interface RushAwardedPeriod {
    key: string
    kind: RushPeriodKind
    winners: RushPeriodWinner[]
}

export interface RushWinners {
    holders: RushHolder[]
    provisional: RushProvisionalWinner[]
    total: number
    periods: RushAwardedPeriod[]
}

export interface RushUserYear {
    key: string
    score: number
    rank: number | null
    maps_counted: number
}

export interface RushUserMonth extends RushUserYear {
    gained: number
    rising_rank: number | null
}

export interface RushTrophy {
    kind: RushKind
    period: string
    value: number
    awarded_at: string
}

export interface RushHeldTitle {
    kind: RushKind
    period: string
    awarded_at: string
    selected: boolean
    title: RushTitle
}

export interface RushUser {
    user_id: string
    rating: number
    rank: number | null
    maps_counted: number
    calculated_at: string | null
    month: RushUserMonth
    year: RushUserYear
    trophies: RushTrophy[]
    held_titles: RushHeldTitle[]
}

export interface RushUserMap {
    map: string
    place: number
    players: number
    place_points: number
    current_points: number
    cap_id: string
    cap_time_seconds: number
    set_at: string
    age_days: number
}

export interface RushUserMaps {
    total: number
    rows: RushUserMap[]
}

export interface RushHistoryDay {
    day: string
    rating: number
    rank: number
}

export interface RushUserHistory {
    days: RushHistoryDay[]
}

export interface RushMapPointsRow {
    user_id: string
    place: number
    place_points: number
    cap_id: string
}

export interface RushMapPoints {
    map: string
    players: number
    rows: RushMapPointsRow[]
}

export interface RushPageParams {
    limit?: number
    offset?: number
}

export interface RushListParams extends RushPageParams {
    search?: string
}

export interface RushPeriodParams<Race extends RushRace = RushRace> extends RushListParams {
    race?: Race
}

function rushPath(path: string, { race, limit, offset, search }: RushPeriodParams = {}): string {
    const usp = new URLSearchParams()
    if (race) usp.set('race', race)
    if (limit !== undefined) usp.set('limit', String(limit))
    if (offset !== undefined) usp.set('offset', String(offset))
    if (search) usp.set('search', search)
    const query = usp.toString()
    return `/v2/rush/${path}${query ? `?${query}` : ''}`
}

function normaliseRushPlayer(raw: any): RushPlayer {
    return { user_id: String(raw.user_id), alias: raw.alias ?? null, active_title: normaliseActiveTitle(raw.active_title) }
}

function normaliseRushRatingRow(raw: any): RushRatingRow {
    return { ...normaliseRushPlayer(raw), rank: asNum(raw.rank), rating: asNum(raw.rating), maps_counted: asNum(raw.maps_counted) }
}

function normaliseRushScoreRow(raw: any): RushScoreRow {
    return { ...normaliseRushPlayer(raw), rank: asNum(raw.rank), score: asNum(raw.score), maps_counted: asNum(raw.maps_counted) }
}

function normaliseRushRisingRow(raw: any): RushRisingRow {
    return {
        ...normaliseRushPlayer(raw),
        rank: asNum(raw.rank),
        gained: asNum(raw.gained),
        rating_start: asNum(raw.rating_start),
        rating_end: asNum(raw.rating_end),
    }
}

function normaliseRushRanking<Row>(raw: any, normaliseRow: (row: any) => Row) {
    const me = asNonEmptyObj(raw.me)
    return {
        calculated_at: asStr(raw.calculated_at) || null,
        total: asNum(raw.total),
        rows: asArray(raw.rows).map(normaliseRow),
        me: me && normaliseRow(me),
    }
}

function normaliseRushPeriod(raw: any): RushScorePeriod | RushRisingPeriod {
    const period = {
        key: asStr(raw.key),
        state: raw.state,
        starts_at: asStr(raw.starts_at),
        ends_at: asStr(raw.ends_at),
        awards_at: asStr(raw.awards_at),
    }
    return raw.race === 'rising'
        ? { ...period, kind: 'month', race: 'rising', ...normaliseRushRanking(raw, normaliseRushRisingRow) }
        : { ...period, kind: raw.kind, race: 'score', ...normaliseRushRanking(raw, normaliseRushScoreRow) }
}

function normaliseRushTitle(raw: any): RushTitle {
    return { ...toActiveTitle(raw)!, id: String(raw.id) }
}

function normaliseRushPeriodWinner(raw: any): RushPeriodWinner {
    return { ...normaliseRushPlayer(raw), kind: raw.kind, value: asNum(raw.value), maps_counted: asNumOrNull(raw.maps_counted) }
}

function normaliseRushProvisionalWinner(raw: any): RushProvisionalWinner {
    return { ...normaliseRushPeriodWinner(raw), period: asStr(raw.period) }
}

function normaliseRushHolder(raw: any): RushHolder {
    return { ...normaliseRushProvisionalWinner(raw), awarded_at: asStr(raw.awarded_at), title: normaliseRushTitle(raw.title) }
}

function normaliseRushAwardedPeriod(raw: any): RushAwardedPeriod {
    return { key: asStr(raw.key), kind: raw.kind, winners: asArray(raw.winners).map(normaliseRushPeriodWinner) }
}

function normaliseRushWinners(raw: any): RushWinners {
    return {
        holders: asArray(raw.holders).map(normaliseRushHolder),
        provisional: asArray(raw.provisional).map(normaliseRushProvisionalWinner),
        total: asNum(raw.total),
        periods: asArray(raw.periods).map(normaliseRushAwardedPeriod),
    }
}

function normaliseRushUserYear(raw: any): RushUserYear {
    return { key: asStr(raw?.key), score: asNum(raw?.score), rank: asNumOrNull(raw?.rank), maps_counted: asNum(raw?.maps_counted) }
}

function normaliseRushUserMonth(raw: any): RushUserMonth {
    return { ...normaliseRushUserYear(raw), gained: asNum(raw?.gained), rising_rank: asNumOrNull(raw?.rising_rank) }
}

function normaliseRushTrophy(raw: any): RushTrophy {
    return { kind: raw.kind, period: asStr(raw.period), value: asNum(raw.value), awarded_at: asStr(raw.awarded_at) }
}

function normaliseRushHeldTitle(raw: any): RushHeldTitle {
    return {
        kind: raw.kind,
        period: asStr(raw.period),
        awarded_at: asStr(raw.awarded_at),
        selected: Boolean(raw.selected),
        title: normaliseRushTitle(raw.title),
    }
}

function normaliseRushUser(raw: any): RushUser {
    return {
        user_id: String(raw.user_id),
        rating: asNum(raw.rating),
        rank: asNumOrNull(raw.rank),
        maps_counted: asNum(raw.maps_counted),
        calculated_at: asStr(raw.calculated_at) || null,
        month: normaliseRushUserMonth(raw.month),
        year: normaliseRushUserYear(raw.year),
        trophies: asArray(raw.trophies).map(normaliseRushTrophy),
        held_titles: asArray(raw.held_titles).map(normaliseRushHeldTitle),
    }
}

function normaliseRushUserMap(raw: any): RushUserMap {
    return {
        map: asStr(raw.map),
        place: asNum(raw.place),
        players: asNum(raw.players),
        place_points: asNum(raw.place_points),
        current_points: asNum(raw.current_points),
        cap_id: String(raw.cap_id),
        cap_time_seconds: asNum(raw.cap_time_seconds),
        set_at: asStr(raw.set_at),
        age_days: asNum(raw.age_days),
    }
}

function normaliseRushHistoryDay(raw: any): RushHistoryDay {
    return { day: asStr(raw.day), rating: asNum(raw.rating), rank: asNum(raw.rank) }
}

function normaliseRushMapPointsRow(raw: any): RushMapPointsRow {
    return { user_id: String(raw.user_id), place: asNum(raw.place), place_points: asNum(raw.place_points), cap_id: String(raw.cap_id) }
}

function rushUserPath(userId: string | number): string {
    return `users/${encodeURIComponent(String(userId))}`
}

export async function fetchRushRatings(accessToken: string, params: RushListParams = {}, signal?: AbortSignal): Promise<RushRatings> {
    return normaliseRushRanking(await apiGet<any>(rushPath('ratings', params), { token: accessToken, signal }), normaliseRushRatingRow)
}

export async function fetchRushPeriod<Race extends RushRace = 'score'>(
    accessToken: string,
    key: string,
    params: RushPeriodParams<Race> = {},
    signal?: AbortSignal,
): Promise<RushPeriodByRace[Race]> {
    const raw = await apiGet<any>(rushPath(`periods/${encodeURIComponent(key)}`, params), { token: accessToken, signal })
    return normaliseRushPeriod(raw) as RushPeriodByRace[Race]
}

export async function fetchRushWinners(accessToken: string, params: RushPageParams = {}, signal?: AbortSignal): Promise<RushWinners> {
    return normaliseRushWinners(await apiGet<any>(rushPath('winners', params), { token: accessToken, signal }))
}

export async function fetchRushUser(accessToken: string, userId: string | number, signal?: AbortSignal): Promise<RushUser> {
    return normaliseRushUser(await apiGet<any>(rushPath(rushUserPath(userId)), { token: accessToken, signal }))
}

export async function fetchRushUserMaps(accessToken: string, userId: string | number, signal?: AbortSignal): Promise<RushUserMaps> {
    const raw = await apiGet<any>(rushPath(`${rushUserPath(userId)}/maps`), { token: accessToken, signal })
    return { total: asNum(raw.total), rows: asArray(raw.rows).map(normaliseRushUserMap) }
}

export async function fetchRushUserHistory(accessToken: string, userId: string | number, signal?: AbortSignal): Promise<RushUserHistory> {
    const raw = await apiGet<any>(rushPath(`${rushUserPath(userId)}/history`), { token: accessToken, signal })
    return { days: asArray(raw.days).map(normaliseRushHistoryDay) }
}

export async function fetchRushMapPoints(accessToken: string, mapName: string, signal?: AbortSignal): Promise<RushMapPoints> {
    const raw = await apiGet<any>(rushPath(`maps/${encodeURIComponent(mapName)}`), { token: accessToken, signal })
    return { map: asStr(raw.map), players: asNum(raw.players), rows: asArray(raw.rows).map(normaliseRushMapPointsRow) }
}

export type TeamRole = 'owner' | 'admin' | 'member'
export type TeamMemberStatus = 'invited' | 'active' | 'blocked'
export type TeamSort = 'added' | 'members' | 'name' | 'world_records' | 'caps' | 'playtime'

export interface TeamRanks {
    world_records: number | null
    caps: number | null
    playtime: number | null
}

export interface TeamStats {
    caps: number
    world_records: number
    playtime_seconds: number
    spectator_seconds: number
    ranks: TeamRanks
}

export interface TeamCore {
    id: string
    name: string
    tag: string | null
    tag_position: TeamTagPosition | null
    tag_style: TeamTagStyle
    tag_spaced: boolean
    is_open: boolean
    owner: string
    owner_alias?: string | null
    owner_title?: ActiveTitle | null
    member_count: number
    has_avatar: boolean
    avatar_updated: string | null
    added: string | null
    stats?: TeamStats | null
}

export interface TeamMember {
    user: string
    /** Display name: the clan tag is already applied by the API. */
    alias: string | null
    /** The untagged alias. Use this when composing a preview, never `alias`. */
    raw_alias: string | null
    role: TeamRole
    status: TeamMemberStatus
    joined_at: string | null
    tag: string | null
    tag_position: TeamTagPosition | null
    tag_number: number | null
    tag_hidden: boolean
    title?: ActiveTitle | null
}

export interface TeamDetail extends TeamCore {
    members: TeamMember[]
}

export interface TeamDirectoryPage {
    total: number
    ranked_teams: number
    teams: TeamCore[]
}

export type TeamActivityType = 'cap' | 'world_record' | 'playtime'

export interface TeamActivityItem {
    type: TeamActivityType
    user: string
    alias: string | null
    title: ActiveTitle | null
    map: string | null
    cap_id: string | null
    cap_time_seconds: number | null
    time_played_seconds: number | null
    medal: string | null
    verified: boolean | null
    added: string | null
}

export interface TeamActivityPage {
    total: number
    caps: number
    world_records: number
    playtime: number
    playtime_seconds: number
    spectator_seconds: number
    ranks: TeamRanks
    ranked_teams: number
    items: TeamActivityItem[]
}

export interface CreateTeamInput {
    name: string
    tag?: string | null
    tag_position?: TeamTagPosition
    tag_style?: TeamTagStyle
    tag_spaced?: boolean
    is_open?: boolean
}

export interface UpdateTeamInput {
    name?: string
    tag?: string | null
    tag_position?: TeamTagPosition
    tag_style?: TeamTagStyle
    tag_spaced?: boolean
    is_open?: boolean
}

export interface TeamDirectoryParams {
    limit?: number
    offset?: number
    search?: string
    isOpen?: boolean
    sort?: TeamSort
    order?: 'asc' | 'desc'
}

function asRank(value: unknown): number | null {
    const rank = asNum(value, 0)
    return rank > 0 ? rank : null
}

function normaliseTeamRanks(raw: unknown): TeamRanks {
    const ranks = (raw ?? {}) as { [K in keyof TeamRanks]?: unknown }
    return {
        world_records: asRank(ranks.world_records),
        caps: asRank(ranks.caps),
        playtime: asRank(ranks.playtime),
    }
}

function normaliseTeamStats(raw: unknown): TeamStats {
    const stats = (raw ?? {}) as Partial<TeamStats>
    return {
        caps: asNum(stats.caps),
        world_records: asNum(stats.world_records),
        playtime_seconds: asNum(stats.playtime_seconds),
        spectator_seconds: asNum(stats.spectator_seconds),
        ranks: normaliseTeamRanks(stats.ranks),
    }
}

function normaliseTeamDetail(raw: TeamDetail): TeamDetail {
    return {
        ...raw,
        member_count: asNum((raw as any)?.member_count),
        members: asArray((raw as any)?.members),
    }
}

async function apiGetTeamDetail(path: string, opts: ApiRequestOptions = {}): Promise<TeamDetail> {
    return normaliseTeamDetail(await apiGet<TeamDetail>(path, opts))
}

export async function createTeam(accessToken: string, input: CreateTeamInput): Promise<TeamDetail> {
    return apiGetTeamDetail('/teams/', { token: accessToken, method: 'POST', body: input })
}

export async function fetchTeams(accessToken: string, params: TeamDirectoryParams = {}): Promise<TeamDirectoryPage> {
    const usp = new URLSearchParams()
    if (params.limit !== undefined) usp.set('limit', String(params.limit))
    if (params.offset !== undefined) usp.set('offset', String(params.offset))
    if (params.search) usp.set('search', params.search)
    if (params.isOpen !== undefined) usp.set('is_open', String(params.isOpen))
    if (params.sort) usp.set('sort', params.sort)
    if (params.order) usp.set('order', params.order)
    const page = await apiGet<TeamDirectoryPage>(`/teams/?${usp.toString()}`, { token: accessToken })
    const teams = asArray<TeamCore>((page as any)?.teams)
    return {
        total: asNum((page as any)?.total, teams.length),
        ranked_teams: asNum((page as any)?.ranked_teams, teams.length),
        teams: teams.map(team => ({
            ...team,
            owner_alias: team.owner_alias || null,
            owner_title: toActiveTitle(asNonEmptyObj<RawActiveTitle>((team as any)?.owner_title)),
            member_count: asNum(team.member_count),
            stats: normaliseTeamStats(team.stats),
        })),
    }
}

export async function fetchTeam(accessToken: string, teamId: string): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}`, { token: accessToken })
}

export async function fetchTeamActivity(
    accessToken: string,
    teamId: string,
    params: { limit?: number } = {},
): Promise<TeamActivityPage> {
    const usp = new URLSearchParams()
    if (params.limit !== undefined) usp.set('limit', String(params.limit))
    const page = await apiGet<TeamActivityPage>(`/teams/${encodeURIComponent(teamId)}/activity?${usp.toString()}`, { token: accessToken })
    return {
        total: asNum((page as any)?.total),
        caps: asNum((page as any)?.caps),
        world_records: asNum((page as any)?.world_records),
        playtime: asNum((page as any)?.playtime),
        playtime_seconds: asNum((page as any)?.playtime_seconds),
        spectator_seconds: asNum((page as any)?.spectator_seconds),
        ranks: normaliseTeamRanks((page as any)?.ranks),
        ranked_teams: asNum((page as any)?.ranked_teams),
        items: asArray<TeamActivityItem>((page as any)?.items),
    }
}

export type TeamAuditAction =
    | 'create' | 'update' | 'invite' | 'apply' | 'withdraw' | 'decline' | 'join'
    | 'approve' | 'deny' | 'block' | 'unblock' | 'kick' | 'promote' | 'demote' | 'transfer' | 'leave'
    | 'number' | 'avatar'

export interface TeamAuditEntry {
    id: string
    action: TeamAuditAction | string
    actor: string | null
    actor_alias: string | null
    target: string | null
    target_alias: string | null
    created_at: string | null
}

export async function fetchTeamAudit(
    accessToken: string,
    teamId: string,
    params: { limit?: number } = {},
): Promise<TeamAuditEntry[]> {
    const usp = new URLSearchParams()
    if (params.limit !== undefined) usp.set('limit', String(params.limit))
    return apiGetList<TeamAuditEntry>(`/teams/${encodeURIComponent(teamId)}/audit?${usp.toString()}`, { token: accessToken })
}

export async function updateTeam(accessToken: string, teamId: string, input: UpdateTeamInput): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}`, { token: accessToken, method: 'PATCH', body: input })
}

export async function disbandTeam(accessToken: string, teamId: string): Promise<{ id: string; disbanded: boolean }> {
    return apiGet(`/teams/${encodeURIComponent(teamId)}`, { token: accessToken, method: 'DELETE' })
}

export async function transferTeamOwnership(accessToken: string, teamId: string, user: string): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/transfer`, { token: accessToken, method: 'POST', body: { user } })
}

export async function fetchTeamMembers(accessToken: string, teamId: string): Promise<TeamMember[]> {
    return apiGetList<TeamMember>(`/teams/${encodeURIComponent(teamId)}/members`, { token: accessToken })
}

export async function inviteToTeam(accessToken: string, teamId: string, user: string): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/invite`, { token: accessToken, method: 'POST', body: { user } })
}

export async function joinTeam(accessToken: string, teamId: string): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/join`, { token: accessToken, method: 'POST' })
}

export async function acceptTeamInvite(accessToken: string, teamId: string): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/accept`, { token: accessToken, method: 'POST' })
}

export async function declineTeamInvite(accessToken: string, teamId: string): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/decline`, { token: accessToken, method: 'POST' })
}

export async function leaveTeam(accessToken: string, teamId: string): Promise<{ id: string; left: boolean }> {
    return apiGet(`/teams/${encodeURIComponent(teamId)}/leave`, { token: accessToken, method: 'POST' })
}

export async function denyTeamMember(accessToken: string, teamId: string, user: string): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(user)}/deny`, { token: accessToken, method: 'POST' })
}

export async function unblockTeamMember(accessToken: string, teamId: string, user: string): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(user)}/unblock`, { token: accessToken, method: 'POST' })
}

export async function kickTeamMember(accessToken: string, teamId: string, user: string, block = false): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(user)}/kick`, { token: accessToken, method: 'POST', body: { block } })
}

export async function setTeamMemberRole(accessToken: string, teamId: string, user: string, role: 'admin' | 'member'): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(user)}/role`, { token: accessToken, method: 'POST', body: { role } })
}

export async function setTeamMemberNumber(accessToken: string, teamId: string, user: string, number: number | null): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(user)}/number`, { token: accessToken, method: 'POST', body: { number } })
}

export function teamAvatarUrl(team: Pick<TeamCore, 'id' | 'has_avatar' | 'avatar_updated'>): string | null {
    if (!team.has_avatar) return null
    const version = encodeURIComponent(team.avatar_updated ?? '')
    return `${API_BASE_URL}/teams/${encodeURIComponent(team.id)}/avatar?v=${version}`
}

export async function uploadTeamAvatar(accessToken: string, teamId: string, file: Blob, filename: string): Promise<TeamDetail> {
    const formData = new FormData()
    formData.append('file', file, filename)
    const res = await fetch(`${API_BASE_URL}/teams/${encodeURIComponent(teamId)}/avatar`, {
        method: 'POST',
        headers: bearerHeaders(accessToken),
        body: formData,
    })
    if (!res.ok) {
        throw await apiErrorFor(res)
    }
    const json = await res.json()
    if (json && json.success && json.data) {
        return normaliseTeamDetail(json.data as TeamDetail)
    }
    throw new Error('Invalid response format from server')
}

export async function deleteTeamAvatar(accessToken: string, teamId: string): Promise<TeamDetail> {
    return apiGetTeamDetail(`/teams/${encodeURIComponent(teamId)}/avatar`, { token: accessToken, method: 'DELETE' })
}

export async function fetchMyTeam(accessToken: string): Promise<TeamDetail | null> {
    const data = await apiGet<{ team: TeamDetail | null }>('/me/team', { token: accessToken })
    return data.team ? normaliseTeamDetail(data.team) : null
}

export async function setMyTagHidden(accessToken: string, tagHidden: boolean): Promise<TeamDetail | null> {
    const data = await apiGet<{ team: TeamDetail | null }>('/me/team', { token: accessToken, method: 'PATCH', body: { tag_hidden: tagHidden } })
    return data.team ? normaliseTeamDetail(data.team) : null
}

export async function fetchMyInvitations(accessToken: string): Promise<TeamCore[]> {
    return apiGetList<TeamCore>('/me/invitations', { token: accessToken })
}

export type EventStatus = 'draft' | 'announced' | 'signups_open' | 'signups_closed' | 'active' | 'completed' | 'archived'
export type EventTeamStatus = 'pending' | 'registered' | 'withdrawn' | 'disqualified' | 'waitlisted'
export type EventMemberRole = 'captain' | 'member'
export type EventMemberStatus = 'invited' | 'active'

export interface EventSummary {
    id: string
    slug: string
    name: string
    summary: string | null
    team_size: number
    bracket_type: string | null
    status: EventStatus
    signups_open: boolean
    signup_opens_at: string | null
    signup_closes_at: string | null
    starts_at: string | null
    ends_at: string | null
    max_teams: number | null
    team_count: number
    registered_team_count: number
    created_at: string | null
    published_at?: string | null
}

export interface EventDetail extends EventSummary {
    description: string | null
    rules: string | null
    predictions_enabled?: boolean
    achievements_enabled?: boolean
}

export interface EventTeamMember {
    user: string
    alias: string | null
    flag: string | null
    role: EventMemberRole
    status: EventMemberStatus
    joined_at: string | null
    invited_at: string | null
    timezone?: string | null
    availability?: string | null
}

export interface EventTeam {
    id: string
    tournament_id: string
    name: string
    captain: string
    status: EventTeamStatus
    division: string | null
    seed: number | null
    member_count: number
    members: EventTeamMember[]
    created_at: string | null
}

export interface EventLfpEntry {
    user: string
    alias: string | null
    flag: string | null
    timezone: string | null
    availability: string | null
    note: string | null
    created_at: string | null
}

export interface EventVolunteer {
    streaming: boolean
    casting: boolean
    admining: boolean
    note: string | null
}

export interface MyPickBanSession {
    match_id: string
    status: 'lobby' | 'running' | 'paused'
}

export interface MyEventStatus {
    team: EventTeam | null
    invitations: EventTeam[]
    lfp: EventLfpEntry | null
    volunteer: EventVolunteer | null
    can_manage?: boolean
    can_manage_bracket?: boolean
    is_streamer?: boolean
    pick_ban_session: MyPickBanSession | null
}

export interface EventSignupFields {
    timezone?: string | null
    availability?: string | null
    volunteer?: Partial<EventVolunteer> | null
}

export interface CreateEventTeamInput extends EventSignupFields {
    name: string
    partner?: string | null
}

export function eventErrorMessage(e: unknown): string {
    if (e instanceof Error && e.message) return e.message
    return 'Something went wrong. Please try again.'
}

export async function fetchEvents(accessToken: string, signal?: AbortSignal): Promise<EventSummary[]> {
    const data = await apiGet<{ items: EventSummary[] }>('/tournaments/', { token: accessToken, signal })
    return data.items ?? []
}

export interface CelebrationMember {
    user: string
    alias: string | null
    title: RawActiveTitle | null
}

export interface CelebrationPlace {
    place: 1 | 2 | 3
    team: { id: string; name: string; members: CelebrationMember[] }
}

export interface Celebration {
    slug: string
    name: string
    ends_at: string
    final_score: { winner: number; loser: number }
    podium: CelebrationPlace[]
    message: string | null
}

export async function fetchCelebration(signal?: AbortSignal): Promise<Celebration | null> {
    const data = await apiGet<{ celebration: Celebration | null }>('/tournaments/celebration', { signal })
    return data.celebration
}

export async function fetchEvent(accessToken: string, slug: string, signal?: AbortSignal): Promise<EventDetail> {
    const data = await apiGet<{ tournament: EventDetail }>(`/tournaments/${encodeURIComponent(slug)}`, { token: accessToken, signal })
    return data.tournament
}

export async function fetchEventTeams(accessToken: string, slug: string, signal?: AbortSignal): Promise<EventTeam[]> {
    const data = await apiGet<{ items: EventTeam[] }>(`/tournaments/${encodeURIComponent(slug)}/teams`, { token: accessToken, signal })
    return data.items ?? []
}

export async function fetchEventLfp(accessToken: string, slug: string, signal?: AbortSignal): Promise<EventLfpEntry[]> {
    const data = await apiGet<{ items: EventLfpEntry[] }>(`/tournaments/${encodeURIComponent(slug)}/lfp`, { token: accessToken, signal })
    return data.items ?? []
}

export async function fetchMyEventStatus(accessToken: string, slug: string, signal?: AbortSignal): Promise<MyEventStatus> {
    return apiGet<MyEventStatus>(`/tournaments/${encodeURIComponent(slug)}/me`, { token: accessToken, signal })
}

export type EventMembershipStatus = 'invited' | 'active'

export interface MyTournamentMembership {
    tournament: EventSummary
    team: EventTeam
    membership_status: EventMembershipStatus
    pick_ban_session: MyPickBanSession | null
}

export async function fetchMyTournaments(accessToken: string, signal?: AbortSignal): Promise<MyTournamentMembership[]> {
    const data = await apiGet<{ items: MyTournamentMembership[] }>('/me/tournaments', { token: accessToken, signal })
    return data.items ?? []
}

export type ScheduleProposalStatus = 'open' | 'accepted' | 'withdrawn' | 'superseded'

export interface ScheduleSlot {
    starts_at: string
    expired: boolean
}

export interface ScheduleProposal {
    id: string
    team_id: string
    note: string | null
    status: ScheduleProposalStatus
    slots: ScheduleSlot[]
    created_by: string
    created_at: string
    updated_at: string | null
}

export interface ScheduleEntry {
    tournament: { id: string; slug: string; name: string }
    match: EventMatch
    slot_window: ResolvedWindow
    schedulable: boolean
    reason: string | null
    whose_turn: string | null
    proposal: ScheduleProposal | null
}

export async function fetchMySchedule(accessToken: string, signal?: AbortSignal): Promise<ScheduleEntry[]> {
    const data = await apiGet<{ items: ScheduleEntry[] }>('/me/schedule', { token: accessToken, signal })
    return data.items ?? []
}

export interface EventStreamer {
    id: string
    display_name: string | null
    twitch_url: string | null
}

export interface EventMatchAdmin {
    id: string
    display_name: string | null
    role: number
    event_manager: boolean
}

export type MyMatchRole = 'player' | 'streamer' | 'match_admin'

export interface MyMatchEntry {
    match: EventMatch
    stage: { key: string; name: string }
    roles: MyMatchRole[]
    streamer: EventStreamer | null
    match_admin?: EventMatchAdmin | null
    side_color: SideColor | null
}

export async function fetchMyEventMatches(accessToken: string, slug: string, signal?: AbortSignal): Promise<MyMatchEntry[]> {
    const data = await apiGetOr<{ items?: MyMatchEntry[] }>(`/tournaments/${encodeURIComponent(slug)}/me/matches`, { items: [] }, { token: accessToken, signal })
    return asArray<MyMatchEntry>(data.items)
}

export interface ScheduleOversightEntry extends ScheduleEntry {
    overdue: boolean
    stalled_since: string | null
}

export async function fetchEventScheduleOversight(accessToken: string, slug: string, signal?: AbortSignal): Promise<ScheduleOversightEntry[]> {
    const data = await apiGet<{ items: ScheduleOversightEntry[] }>(`/tournaments/${encodeURIComponent(slug)}/admin/schedule`, { token: accessToken, signal })
    return data.items ?? []
}

export interface EventSchedulingRoundWindow {
    round_no: number
    opens_at: string | null
    closes_at: string | null
}

export interface EventSchedulingStage {
    id: string
    key: string
    name: string
    kind: EventStageKind
    window_opens_at: string | null
    window_closes_at: string | null
    default_round_duration_days: number | null
    expected_match_duration_minutes: number | null
    effective_match_duration_minutes: number | null
    rounds: EventSchedulingRoundWindow[]
}

export interface EventSchedulingConfig {
    tournament: { starts_at: string | null; ends_at: string | null }
    stages: EventSchedulingStage[]
}

export async function fetchEventScheduling(accessToken: string, slug: string, signal?: AbortSignal): Promise<EventSchedulingConfig> {
    return apiGet<EventSchedulingConfig>(eventPath(slug, '/admin/scheduling'), { token: accessToken, signal })
}

export interface EventStageWindowInput {
    window_opens_at?: string | null
    window_closes_at?: string | null
    default_round_duration_days?: number | null
    expected_match_duration_minutes?: number | null
}

export async function updateEventStageWindow(accessToken: string, slug: string, stageKey: string, input: EventStageWindowInput): Promise<void> {
    await apiGet(eventPath(slug, `/admin/stages/${encodeURIComponent(stageKey)}/window`), { token: accessToken, method: 'PATCH', body: input })
}

export async function createEventTeam(accessToken: string, slug: string, input: CreateEventTeamInput): Promise<EventTeam> {
    const data = await apiGet<{ team: EventTeam }>(`/tournaments/${encodeURIComponent(slug)}/teams`, { token: accessToken, method: 'POST', body: input })
    return data.team
}

export async function inviteEventPartner(accessToken: string, slug: string, teamId: string, user: string): Promise<EventTeam> {
    const data = await apiGet<{ team: EventTeam }>(`/tournaments/${encodeURIComponent(slug)}/teams/${encodeURIComponent(teamId)}/invite`, { token: accessToken, method: 'POST', body: { user } })
    return data.team
}

export async function acceptEventInvite(accessToken: string, slug: string, teamId: string, input: EventSignupFields): Promise<EventTeam> {
    const data = await apiGet<{ team: EventTeam }>(`/tournaments/${encodeURIComponent(slug)}/teams/${encodeURIComponent(teamId)}/accept`, { token: accessToken, method: 'POST', body: input })
    return data.team
}

export async function declineEventInvite(accessToken: string, slug: string, teamId: string): Promise<EventTeam> {
    const data = await apiGet<{ team: EventTeam }>(`/tournaments/${encodeURIComponent(slug)}/teams/${encodeURIComponent(teamId)}/decline`, { token: accessToken, method: 'POST' })
    return data.team
}

export async function updateEventTeam(accessToken: string, slug: string, teamId: string, input: { name?: string; timezone?: string | null; availability?: string | null }): Promise<EventTeam> {
    const data = await apiGet<{ team: EventTeam }>(`/tournaments/${encodeURIComponent(slug)}/teams/${encodeURIComponent(teamId)}`, { token: accessToken, method: 'PATCH', body: input })
    return data.team
}

export async function deleteEventTeam(accessToken: string, slug: string, teamId: string): Promise<{ id: string; deleted: boolean }> {
    return apiGet(`/tournaments/${encodeURIComponent(slug)}/teams/${encodeURIComponent(teamId)}`, { token: accessToken, method: 'DELETE' })
}

export async function joinEventLfp(accessToken: string, slug: string, input: EventSignupFields & { note?: string | null }): Promise<EventLfpEntry> {
    const data = await apiGet<{ lfp: EventLfpEntry }>(`/tournaments/${encodeURIComponent(slug)}/lfp`, { token: accessToken, method: 'POST', body: input })
    return data.lfp
}

export async function leaveEventLfp(accessToken: string, slug: string): Promise<{ left: boolean }> {
    return apiGet(`/tournaments/${encodeURIComponent(slug)}/lfp`, { token: accessToken, method: 'DELETE' })
}

export async function setEventVolunteer(accessToken: string, slug: string, input: Partial<EventVolunteer>): Promise<EventVolunteer> {
    const data = await apiGet<{ volunteer: EventVolunteer }>(`/tournaments/${encodeURIComponent(slug)}/volunteer`, { token: accessToken, method: 'PUT', body: input })
    return data.volunteer
}

export async function deleteEventVolunteer(accessToken: string, slug: string): Promise<{ deleted: boolean }> {
    return apiGet(`/tournaments/${encodeURIComponent(slug)}/volunteer`, { token: accessToken, method: 'DELETE' })
}

export interface EventManager {
    user: string
    alias: string | null
    flag: string | null
    granted_by: string | null
    granted_by_alias: string | null
    created_at: string | null
}

export interface AdminEventInput {
    slug?: string
    name?: string
    summary?: string | null
    description?: string | null
    rules?: string | null
    team_size?: number
    bracket_type?: string | null
    status?: EventStatus
    signup_opens_at?: string | null
    signup_closes_at?: string | null
    starts_at?: string | null
    ends_at?: string | null
    max_teams?: number | null
}

export interface EventVolunteerRow extends EventVolunteer {
    user: string
    alias: string | null
    flag: string | null
    created_at: string | null
}

export interface EventAuditEntry {
    id: string
    action: string
    team_id: string | null
    match_id: string | null
    actor: string | null
    actor_alias: string | null
    target: string | null
    target_alias: string | null
    created_at: string | null
}

export interface AdminRoleRow {
    user: string
    alias: string | null
    flag: string | null
    role: number
    granted_by: string | null
    granted_by_alias: string | null
    note: string | null
    granted_at: string | null
}

export async function createEvent(accessToken: string, input: AdminEventInput): Promise<EventDetail> {
    const data = await apiGet<{ tournament: EventDetail }>('/tournaments/', { token: accessToken, method: 'POST', body: input })
    return data.tournament
}

export async function updateEvent(accessToken: string, slug: string, input: AdminEventInput): Promise<EventDetail> {
    const data = await apiGet<{ tournament: EventDetail }>(`/tournaments/${encodeURIComponent(slug)}`, { token: accessToken, method: 'PATCH', body: input })
    return data.tournament
}

export async function deleteEvent(accessToken: string, slug: string): Promise<{ deleted: boolean }> {
    return apiGet(`/tournaments/${encodeURIComponent(slug)}`, { token: accessToken, method: 'DELETE' })
}

export async function fetchEventManagers(accessToken: string, slug: string, signal?: AbortSignal): Promise<EventManager[]> {
    const data = await apiGet<{ items: EventManager[] }>(`/tournaments/${encodeURIComponent(slug)}/managers`, { token: accessToken, signal })
    return data.items ?? []
}

export async function grantEventManager(accessToken: string, slug: string, userId: string): Promise<EventManager[]> {
    const data = await apiGet<{ items: EventManager[] }>(`/tournaments/${encodeURIComponent(slug)}/managers/${encodeURIComponent(userId)}`, { token: accessToken, method: 'PUT' })
    return data.items ?? []
}

export async function revokeEventManager(accessToken: string, slug: string, userId: string): Promise<EventManager[]> {
    const data = await apiGet<{ items: EventManager[] }>(`/tournaments/${encodeURIComponent(slug)}/managers/${encodeURIComponent(userId)}`, { token: accessToken, method: 'DELETE' })
    return data.items ?? []
}

export interface RosterEventRef {
    slug: string
    name: string
}

export interface RosterAssignment {
    match_id: string
    event: RosterEventRef
    label: string
    scheduled_at: string | null
}

export interface RosterStreamer {
    user_id: string
    display_name: string | null
    avatar: string
    twitch_url: string | null
    added_by: { id: string; display_name: string | null } | null
    added_at: string | null
    note: string | null
    upcoming_assignments: RosterAssignment[]
}

export interface RosterSuggestion {
    user_id: string
    display_name: string | null
    avatar: string
    twitch_url: string | null
    event: RosterEventRef
    signed_up_at: string | null
}

export async function fetchStreamerRoster(accessToken: string, signal?: AbortSignal): Promise<RosterStreamer[]> {
    const data = await apiGet<{ items: RosterStreamer[] }>('/admin/streamers', { token: accessToken, signal })
    return data.items ?? []
}

export async function putRosterStreamer(accessToken: string, userId: string, note: string | null): Promise<RosterStreamer[]> {
    const data = await apiGet<{ items: RosterStreamer[] }>(`/admin/streamers/${encodeURIComponent(userId)}`, { token: accessToken, method: 'PUT', body: { note } })
    return data.items ?? []
}

export async function removeRosterStreamer(accessToken: string, userId: string): Promise<RosterStreamer[]> {
    const data = await apiGet<{ items: RosterStreamer[] }>(`/admin/streamers/${encodeURIComponent(userId)}`, { token: accessToken, method: 'DELETE' })
    return data.items ?? []
}

export async function fetchRosterSuggestions(accessToken: string, signal?: AbortSignal): Promise<RosterSuggestion[]> {
    const data = await apiGet<{ items: RosterSuggestion[] }>('/admin/streamers/suggestions', { token: accessToken, signal })
    return data.items ?? []
}

export async function fetchEventAdminTeams(accessToken: string, slug: string, signal?: AbortSignal): Promise<EventTeam[]> {
    const data = await apiGet<{ items: EventTeam[] }>(`/tournaments/${encodeURIComponent(slug)}/admin/teams`, { token: accessToken, signal })
    return data.items ?? []
}

export async function updateEventAdminTeam(accessToken: string, slug: string, teamId: string, input: { name?: string; status?: EventTeamStatus; seed?: number | null }): Promise<EventTeam> {
    const data = await apiGet<{ team: EventTeam }>(`/tournaments/${encodeURIComponent(slug)}/admin/teams/${encodeURIComponent(teamId)}`, { token: accessToken, method: 'PATCH', body: input })
    return data.team
}

export async function deleteEventAdminTeam(accessToken: string, slug: string, teamId: string): Promise<{ id: string; deleted: boolean }> {
    return apiGet(`/tournaments/${encodeURIComponent(slug)}/admin/teams/${encodeURIComponent(teamId)}`, { token: accessToken, method: 'DELETE' })
}

export async function kickEventTeamMember(accessToken: string, slug: string, teamId: string, userId: string): Promise<EventTeam> {
    const data = await apiGet<{ team: EventTeam }>(`/tournaments/${encodeURIComponent(slug)}/admin/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(userId)}`, { token: accessToken, method: 'DELETE' })
    return data.team
}

export async function fetchEventVolunteers(accessToken: string, slug: string, signal?: AbortSignal): Promise<EventVolunteerRow[]> {
    const data = await apiGet<{ items: EventVolunteerRow[] }>(`/tournaments/${encodeURIComponent(slug)}/admin/volunteers`, { token: accessToken, signal })
    return data.items ?? []
}

export async function removeEventLfp(accessToken: string, slug: string, userId: string): Promise<{ removed: boolean }> {
    return apiGet(`/tournaments/${encodeURIComponent(slug)}/admin/lfp/${encodeURIComponent(userId)}`, { token: accessToken, method: 'DELETE' })
}

export async function fetchEventAuditLog(accessToken: string, slug: string, params: { limit?: number; offset?: number; matchId?: string } = {}, signal?: AbortSignal): Promise<{ items: EventAuditEntry[]; count: number }> {
    const search = new URLSearchParams()
    if (params.limit != null) search.set('limit', String(params.limit))
    if (params.offset != null) search.set('offset', String(params.offset))
    if (params.matchId) search.set('match_id', params.matchId)
    const qs = search.toString()
    return apiGet(`/tournaments/${encodeURIComponent(slug)}/admin/audit${qs ? `?${qs}` : ''}`, { token: accessToken, signal })
}

export interface AdminHostToken {
    id: string
    name: string
    scopes: string[]
    active: boolean
    created_at: string | null
    last_seen_at: string | null
}

export interface AdminHostRuntime {
    known: boolean
    reachable: boolean | null
    agent_version?: string | null
    polled_at: string | null
    last_success_at?: string | null
    last_error?: string | null
    seconds_since_poll?: number | null
    uptime_seconds?: number | null
    cpu_percent?: number | null
    load?: (number | null)[]
    memory_percent?: number | null
    memory_total_mb?: number | null
    disk_percent?: number | null
    disk_total_mb?: number | null
    net_rx_bytes_sec?: number | null
    net_tx_bytes_sec?: number | null
    server_count?: number | null
    servers_up?: number | null
}

export interface AdminHost {
    id: string
    name: string
    region: string | null
    ip: string | null
    agent_port: number
    control_port: number | null
    active: boolean
    created_at: string | null
    token: AdminHostToken | null
    runtime?: AdminHostRuntime
}

export interface AdminHostServer {
    id: string
    name: string
    region: string | null
    ip: string | null
    port: number
    active: boolean
    certified_records: boolean
    state: string | null
    host_ref: string | null
}

export interface AdminServerUpdate {
    ip?: string
    port?: number
    active?: boolean
    state?: string
    host_ref?: string | null
}

export interface AdminHostsResponse {
    hosts: AdminHost[]
    servers: AdminHostServer[]
    available_scopes: string[]
}

export interface AdminHostInput {
    name: string
    region?: string | null
    ip?: string | null
    agent_port?: number
    control_port?: number | null
    active?: boolean
}

export async function fetchAdminHosts(accessToken: string, signal?: AbortSignal): Promise<AdminHostsResponse> {
    return apiGet('/admin/hosts', { token: accessToken, signal })
}

export async function createAdminHost(accessToken: string, input: AdminHostInput): Promise<AdminHost> {
    return apiGet('/admin/hosts', { token: accessToken, method: 'POST', body: input })
}

export async function updateAdminHost(accessToken: string, hostId: string, input: Partial<AdminHostInput>): Promise<AdminHost> {
    return apiGet(`/admin/hosts/${encodeURIComponent(hostId)}`, { token: accessToken, method: 'PATCH', body: input })
}

export async function setAdminHostServers(
    accessToken: string,
    hostId: string,
    serverIds: string[],
): Promise<{ host: AdminHost; servers: AdminHostServer[] }> {
    return apiGet(`/admin/hosts/${encodeURIComponent(hostId)}/servers`, {
        token: accessToken, method: 'PUT', body: { server_ids: serverIds },
    })
}

export async function issueAdminHostToken(
    accessToken: string,
    hostId: string,
    input: { name?: string; scopes?: string[] } = {},
): Promise<{ token: string; service_token: AdminHostToken; replaced: boolean }> {
    return apiGet(`/admin/hosts/${encodeURIComponent(hostId)}/token`, { token: accessToken, method: 'PUT', body: input })
}

export async function removeAdminHostToken(accessToken: string, hostId: string): Promise<{ ok: boolean }> {
    return apiGet(`/admin/hosts/${encodeURIComponent(hostId)}/token`, { token: accessToken, method: 'DELETE' })
}

export async function updateAdminServer(
    accessToken: string,
    serverId: string,
    input: AdminServerUpdate,
): Promise<{ server: AdminHostServer; changed: string[] }> {
    return apiGet(`/admin/servers/${encodeURIComponent(serverId)}`, { token: accessToken, method: 'PATCH', body: input })
}

export interface AdminServerProbe {
    answering: boolean
    map_name: string | null
    num_players: number | null
    max_players: number | null
    updated_at: string | null
    seconds_stale: number | null
}

export interface AdminServerRuntime {
    known: boolean
    process_up: boolean | null
    stale: boolean
    matched_by: string | null
    pid: number | null
    cpu_percent: number | null
    memory_mb: number | null
    uptime_seconds: number | null
    observed_at: string | null
    changed_at: string | null
}

export type ServerAction = 'restart' | 'start' | 'stop'

export type ServerUnitState = 'active' | 'activating' | 'failed' | 'held' | 'inactive'

export type ServerControlUnavailable = 'not_managed' | 'agent_unreachable'

export interface ServerControl {
    managed: boolean
    unit_state: ServerUnitState | null
    held: boolean
    restarts: number | null
    started_at: string | null
    actions: ServerAction[]
    unavailable: ServerControlUnavailable | null
}

export interface ServerActionResult {
    server_id: string
    action: ServerAction
    unit_state: ServerUnitState
    held: boolean
}

export type ServerActionErrorCode = 'not_managed' | 'action_not_offered' | 'rate_limited' | 'agent_error'

export interface ServerActionNotOffered {
    unit_state: ServerUnitState
    actions: ServerAction[]
}

export interface ServerActionRateLimited {
    retry_after: number
}

export type ServerActionErrorBody =
    | { success: false; error: string; code: 'not_managed' | 'agent_error' }
    | { success: false; error: string; code: 'action_not_offered'; data: ServerActionNotOffered }
    | { success: false; error: string; code: 'rate_limited'; data: ServerActionRateLimited }

export interface AdminOperationsServer extends AdminHostServer {
    host_name: string | null
    probe: AdminServerProbe
    runtime: AdminServerRuntime
    control?: ServerControl
    ruleset?: ServerOperationsRuleset
    config?: ServerOperationsConfig
    build?: ServerOperationsBuild
    players?: string[] | null
}

export interface AdminServerOperations {
    hosts: AdminHost[]
    servers: AdminOperationsServer[]
    generated_at: string | null
}

export type ServerRuleset = 'casual' | 'certified'

export interface ServerConfigColor {
    r: number
    g: number
    b: number
    a: number
}

export interface ServerConfigValueMap {
    server_name: string
    region: string
    admin_name: string
    admin_email: string
    motd_1: string
    motd_2: string
    motd_3: string
    motd_4: string
    max_players: number
    max_spectators: number
    game_password: string
    mute_spectators: boolean
    tournament: boolean
    start_map: string
    time_limit: number
    goal_team_score: number
    time_attack: boolean
    sudden_death: boolean
    checkpoints: boolean
    player_collisions: boolean
    spectate_after_cap: boolean
    allow_boosted_caps: boolean
    idle_to_spec_minutes: number
    board_label_text: string
    board_label_color: ServerConfigColor
    allowed_teams: number
    spectator_votes: boolean
    mid_game_vote_percent: number
    vote_time_limit: number
    scoreboard_delay: number
    switch_on_empty: boolean
    empty_minutes: number
    random_map: boolean
    default_map: string
    sync_social: boolean
    sync_presence: boolean
}

export type ServerConfigKeyId = keyof ServerConfigValueMap

export type ServerConfigValues = Partial<ServerConfigValueMap>

export type ServerConfigGroup = 'listing' | 'access' | 'match' | 'start_map' | 'gameplay' | 'mapvote' | 'sync'

export type ServerConfigEditor = 'staff' | 'admin'

export type ServerConfigKeyState = 'editable' | 'locked' | 'after_cutover' | 'not_managed'

export type ServerConfigLayout = 'cutover' | 'legacy'

export interface ServerConfigKey {
    id: ServerConfigKeyId
    group: ServerConfigGroup
    editable_by: ServerConfigEditor
    state: ServerConfigKeyState
}

export interface ServerConfigRuntime {
    cached_version: number | null
    applied_version: number | null
    drift: ServerConfigKeyId[]
}

export interface AdminServerConfig {
    server_id: string
    managed: boolean
    layout: ServerConfigLayout | null
    version: number | null
    ruleset: ServerRuleset
    values: ServerConfigValues
    keys: ServerConfigKey[]
    config: ServerConfigRuntime | null
}

export type ServerConfigApplyChoice = 'when_empty' | 'now'

export type ServerConfigApplyMode = ServerConfigApplyChoice | 'next_map'

export interface ServerConfigChange {
    changes: ServerConfigValues & { ruleset?: ServerRuleset }
    apply?: ServerConfigApplyChoice
    reason?: string
}

export type ServerConfigRestart =
    | { unit_state: ServerUnitState; held: boolean }
    | { error: 'rate_limited'; retry_after: number }
    | { error: 'agent_error' }

export interface ServerConfigApply {
    mode: ServerConfigApplyMode
    restart: ServerConfigRestart | null
}

export interface ServerConfigPatchResult extends AdminServerConfig {
    apply: ServerConfigApply
}

export type ServerConfigKeysErrorCode =
    | 'unknown_key'
    | 'invalid_value'
    | 'forbidden_key'
    | 'not_managed'
    | 'after_cutover'
    | 'locked_key'

export type ServerConfigErrorCode = ServerConfigKeysErrorCode | 'reason_required' | 'no_changes'

export interface ServerConfigErrorKeys {
    keys: string[]
}

export type ServerConfigErrorBody =
    | { success: false; error: string; code: ServerConfigKeysErrorCode; data: ServerConfigErrorKeys }
    | { success: false; error: string; code: 'reason_required' | 'no_changes' }

export interface ServerOperationsRuleset {
    desired: ServerRuleset
    in_force: ServerRuleset | null
    pending: boolean
    team_run_active: boolean | null
}

export type ServerConfigState = 'applied' | 'pending' | 'drift' | 'not_managed'

export interface ServerOperationsConfig {
    state: ServerConfigState
    version: number | null
    cached_version: number | null
    applied_version: number | null
    drift: ServerConfigKeyId[]
}

export interface ServerOperationsBuild {
    utbt_build: string | null
    server_packages: string[]
}

export interface ServerListingFields {
    ruleset: ServerRuleset
    region: string | null
    tournament: boolean | null
    password_protected: boolean | null
    sync_ready: boolean
}

export interface ServerRulesetAuditDetails {
    before: { ruleset: ServerRuleset }
    after: { ruleset: ServerRuleset }
}

export interface ServerConfigAuditDetails {
    before: ServerConfigValues
    after: ServerConfigValues
    version: number
    apply: ServerConfigApplyChoice
}

export interface ServerConfigSeedAuditDetails {
    after: ServerConfigValues
    version: number
    renamed?: { before: string; after: string }
}

export interface AdminHostMetricPoint {
    at: string
    cpu_percent: number | null
    cpu_percent_max?: number | null
    memory_percent: number | null
    memory_percent_max?: number | null
    disk_percent: number | null
    load_1: number | null
    net_rx_bytes_sec: number | null
    net_tx_bytes_sec: number | null
    servers_up: number | null
}

export type AdminMetricWindow = '24h' | '1w' | '1m'

export interface AdminHostMetrics {
    host: AdminHost
    window: AdminMetricWindow
    bucket: 'sample' | 'hour'
    points: AdminHostMetricPoint[]
}

export interface AdminHealthEvent {
    id: number
    kind: string
    host_ref: string | null
    host_name: string | null
    server_ref: string | null
    server_name: string | null
    observed_at: string
    detail: { [key: string]: unknown } | null
}

export interface AdminAlert {
    id: string
    kind: string
    severity: 'warning' | 'critical'
    status: 'open' | 'acknowledged' | 'resolved'
    host_ref: string | null
    host_name: string | null
    server_ref: string | null
    server_name: string | null
    raw_server: string | null
    port: number | null
    map_name: string | null
    summary: string
    details: { [key: string]: unknown } | null
    occurrences: number
    first_seen_at: string | null
    last_seen_at: string | null
    acknowledged_by: string | null
    acknowledged_at: string | null
    resolved_at: string | null
    resolution: string | null
}

export interface AdminAlertsResponse {
    items: AdminAlert[]
    open_count: number
    unresolved_count: number
    kinds: string[]
    limit: number
    offset: number
}

export async function fetchAdminHostMetrics(
    accessToken: string,
    hostId: string,
    window: AdminMetricWindow,
    signal?: AbortSignal,
): Promise<AdminHostMetrics> {
    return apiGet(`/admin/hosts/${encodeURIComponent(hostId)}/metrics?window=${window}`, { token: accessToken, signal })
}

export async function fetchAdminHealthEvents(
    accessToken: string,
    params: { server?: string; host?: string; kind?: string; limit?: number; offset?: number } = {},
    signal?: AbortSignal,
): Promise<{ items: AdminHealthEvent[]; limit: number; offset: number }> {
    const query = new URLSearchParams()
    if (params.server) query.set('server', params.server)
    if (params.host) query.set('host', params.host)
    if (params.kind) query.set('kind', params.kind)
    if (params.limit !== undefined) query.set('limit', String(params.limit))
    if (params.offset !== undefined) query.set('offset', String(params.offset))
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return apiGet(`/admin/health-events${suffix}`, { token: accessToken, signal })
}

export async function fetchAdminServerOperations(
    accessToken: string,
    signal?: AbortSignal,
): Promise<AdminServerOperations> {
    return apiGet('/admin/servers/operations', { token: accessToken, signal })
}

export async function fetchAdminRoles(accessToken: string, signal?: AbortSignal): Promise<AdminRoleRow[]> {
    const data = await apiGet<{ items: AdminRoleRow[] }>('/admin/roles', { token: accessToken, signal })
    return data.items ?? []
}

export async function setUserRole(accessToken: string, userId: string, role: number, note?: string): Promise<{ ok: boolean; effective_role: number }> {
    return apiGet(`/admin/roles/${encodeURIComponent(userId)}`, { token: accessToken, method: 'PUT', body: { role, note } })
}

export async function revokeUserRole(accessToken: string, userId: string): Promise<{ ok: boolean; effective_role: number }> {
    return apiGet(`/admin/roles/${encodeURIComponent(userId)}`, { token: accessToken, method: 'DELETE' })
}

export interface AdminUsageCount { key: string; count: number }
export interface AdminUsage {
  window: ActivityWindow
  bucket: 'hour' | 'day' | 'month'
  summary: {
    active_now: { web: number; desktop: number }
    sessions: number
    visitor_metric: { label: string; value: number }
    user_metric: { label: string; value: number }
    page_views: number
    engaged_hours: number
    avg_session_seconds: number
    error_sessions: number
    authenticated_sessions: number
    anonymous_sessions: number
  }
  points: Array<{ t: string; web_sessions: number; desktop_sessions: number; web_visitors: number; desktop_visitors: number; signed_in_users: number; page_views: number; error_sessions: number }>
  breakdowns: { pages: AdminUsageCount[]; outcomes: AdminUsageCount[]; errors: AdminUsageCount[]; versions: AdminUsageCount[]; operating_systems: AdminUsageCount[]; browsers: AdminUsageCount[]; viewports: AdminUsageCount[]; referrers: AdminUsageCount[] }
}
export interface AdminUsageRecent {
  items: Array<{ user_id: string; alias?: string; active_title?: ActiveTitle | null; surface: 'web' | 'desktop'; active: boolean; client_version?: string; os_family?: string; browser_family?: string; viewport_class?: string; last_view: string; started_at: string; last_seen_at: string; visible_seconds: number; page_views: number }>
}
export function fetchAdminUsage(token: string, window: ActivityWindow, signal?: AbortSignal): Promise<AdminUsage> {
  return apiGet<AdminUsage>(`/admin/usage?window=${window}`, { token, signal })
}
export function fetchAdminUsageRecent(token: string, signal?: AbortSignal): Promise<AdminUsageRecent> {
  return apiGet<AdminUsageRecent>('/admin/usage/recent', { token, signal })
}

export type EventStageKind = 'groups' | 'swiss' | 'single_elim'
export type EventStageStatus = 'pending' | 'active' | 'complete'
export type EventEntrantStatus = 'active' | 'qualified' | 'eliminated'
export type EventMatchStatus = 'pending' | 'scheduled' | 'live' | 'complete' | 'bye' | 'forfeit' | 'cancelled'
export type EventMapKind = 'normal' | 'decider'
export type EventSide = 'a' | 'b'

export type EventMapOutcome = EventSide | 'draw'
export type MatchPickBanStatus = 'none' | 'lobby' | 'running' | 'paused' | 'complete'
export type EventMatchMode = 'first_to' | 'all_maps'
export type EventTiebreaker =
    | 'points' | 'map_diff' | 'map_win_pct' | 'head_to_head' | 'wins' | 'losses' | 'caps_for' | 'caps_diff'
    | 'maps_won' | 'maps_lost' | 'common_opponents' | 'deaths' | 'seed'

export const EVENT_TIEBREAKERS: EventTiebreaker[] = [
    'points', 'map_diff', 'map_win_pct', 'head_to_head', 'wins', 'losses', 'caps_for', 'caps_diff',
    'maps_won', 'maps_lost', 'common_opponents', 'deaths', 'seed',
]

export interface EventPointsRow {
    maps_won: number
    maps_lost: number
    points: number
}

export interface EventDeciderSpec {
    kind: 'time_attack'
    rounds_to_win: number
    max_rounds: number
}

export interface EventMatchDefaults {
    best_of: number
    caps_to_win_map: number
    mode: EventMatchMode
    decider: EventDeciderSpec | null
}

export interface EventGroupsConfig {
    group_count: number
    group_size: number
    seeding: 'tiered' | 'snake' | 'random'
    double_round_robin: boolean
    points: EventPointsRow[]
    tiebreakers: EventTiebreaker[]
}

export interface EventSwissEntryRecord {
    group_rank: number
    wins: number
    losses: number
    entry_round: number
}

export interface EventSwissConfig {
    wins_to_qualify: number
    losses_to_eliminate: number
    entry_records: EventSwissEntryRecord[]
    pairing: {
        method: 'fold' | 'adjacent' | 'random'
        avoid_rematch: boolean
        avoid_same_history: boolean
        avoid_same_group: boolean
    }
}

export interface EventPotSource {
    stage: string
    rank: number | null
    qualified_round: number | null
    limit: number | null
    order: 'best' | 'worst'
}

export interface EventPot {
    key: string
    label: string | null
    sources: EventPotSource[]
}

export interface EventElimConfig {
    size: number
    third_place_match: boolean
    avoid_rematch: boolean
    seeding: 'pots' | 'by_seed'
    pots: EventPot[]
    draw: {
        byes: Array<{ pot: string; count: number }>
        matchups: Array<{ a_pot: string; b_pot: string; count: number }>
        remainder: 'random_pairs' | 'fold_pairs'
    }
}

export type EventStageConfig = EventGroupsConfig | EventSwissConfig | EventElimConfig

export interface EventAdvancementRule {
    to_stage: string
    label: string | null
    from_rank?: number
    to_rank?: number
    outcome?: 'qualified'
}

export interface EventStageSpec {
    key: string
    name: string
    kind: EventStageKind
    config: EventStageConfig
    advancement: EventAdvancementRule[]
    match_defaults: EventMatchDefaults | null
    pick_ban?: PickBanBlock | null
}

export interface EventFormatSpec {
    version: number
    match_defaults: EventMatchDefaults
    stages: EventStageSpec[]
}

export interface EventFormatTemplate {
    id: string
    slug: string
    name: string
    summary: string | null
    is_public: boolean
    created_by: string | null
    created_at: string | null
    updated_at: string | null
    spec?: EventFormatSpec
}

export interface EventBracketTeamRef {
    id: string
    name: string | null
    seed: number | null
    status: EventTeamStatus | null
}

export const EVENT_CAP_LINK_SOURCES = ['auto', 'admin'] as const

export type EventCapLinkSource = typeof EVENT_CAP_LINK_SOURCES[number]

export interface EventMatchCapLink {
    cap_id: string
    side: EventSide
    user: string
    alias: string | null
    map: string | null
    cap_time_seconds: number | null
    added: string | null
    source?: EventCapLinkSource
    team_run_id?: string | null
    team_cap_id?: string | null
    team_time_seconds?: number | null
    has_ghost?: boolean
    has_demo?: boolean
}

export interface EventMatchMap {
    id: string
    ordinal: number
    map: string | null
    kind: EventMapKind
    picked_by: EventSide | null
    caps_a: number | null
    caps_b: number | null
    deaths_a: number | null
    deaths_b: number | null
    winner_side: EventMapOutcome | null
    started_at: string | null
    ended_at: string | null
    notes: string | null
    caps?: EventMatchCapLink[]
}

export interface ResolvedWindow {
    opens_at: string | null
    closes_at: string | null
}

export interface EventMatch {
    id: string
    stage_id: string
    group_id: string | null
    round_no: number
    round_label: string | null
    ordinal: number
    team_a: EventBracketTeamRef | null
    team_b: EventBracketTeamRef | null
    slot_a_label: string | null
    slot_b_label: string | null
    best_of: number
    caps_to_win: number
    mode: EventMatchMode
    status: EventMatchStatus
    winner_team_id: string | null
    is_draw: boolean
    score_a: number | null
    score_b: number | null
    caps_a: number | null
    caps_b: number | null
    deaths_a: number | null
    deaths_b: number | null
    scheduled_at: string | null
    resolved_window: ResolvedWindow
    stream_url: string | null
    notes: string | null
    published: boolean
    winner_to_match_id: string | null
    winner_to_slot: EventSide | null
    loser_to_match_id: string | null
    loser_to_slot: EventSide | null
    pick_ban_status: MatchPickBanStatus
    red_team_id: string | null
    red_side_source: MatchSideSource | null
    maps?: EventMatchMap[]
    streamer?: EventStreamer | null
    match_admin?: EventMatchAdmin | null
}

export interface EventStandingRow {
    team_id: string
    team: EventBracketTeamRef | null
    rank: number
    seed: number | null
    played: number
    wins: number
    draws: number
    losses: number
    points: number
    maps_won: number
    maps_lost: number
    map_diff: number
    caps_for: number
    caps_against: number
    caps_diff: number
    deaths: number | null
}

export interface EventBracketGroup {
    id: string
    name: string
    ordinal: number
    standings: EventStandingRow[]
}

export interface EventBracketEntrant {
    team_id: string
    team: EventBracketTeamRef | null
    group_id: string | null
    seed: number | null
    pot: string | null
    source_rank: number | null
    wins: number
    losses: number
    status: EventEntrantStatus
    final_rank: number | null
    rank_override: number | null
    qualified_round: number | null
}

export interface EventBracketStage {
    id: string
    key: string
    name: string
    kind: EventStageKind
    ordinal: number
    status: EventStageStatus
    published: boolean
    expected_match_duration_minutes: number | null
    config: EventStageConfig | null
    groups: EventBracketGroup[]
    entrants: EventBracketEntrant[]
    matches: EventMatch[]
}

export interface EventBracket {
    published: boolean
    format: {
        template: Pick<EventFormatTemplate, 'id' | 'slug' | 'name' | 'summary'> | null
        spec: EventFormatSpec | null
    }
    stages: EventBracketStage[]
}

export interface EventStageDraw {
    stage: EventBracketStage
    relaxed: string[]
    rematches?: string[][]
    round_no?: number
    dry_run: boolean
}

export interface EventCapCandidateMember {
    cap_id: string
    user: string
    alias: string | null
    side: EventSide | null
    cap_time_seconds: number | null
    added: string | null
    verified: boolean
}

export interface EventCapCandidate {
    team_run_id: string | null
    side: EventSide | null
    map: string | null
    complete: boolean
    completed_at: string | null
    members: EventCapCandidateMember[]
}

export const EVENT_STATS_STANDINGS = ['alive', 'eliminated', 'champion', 'withdrawn', 'disqualified'] as const

export type EventStatsStanding = typeof EVENT_STATS_STANDINGS[number]

export const EVENT_STATS_MATCH_STATUSES = ['complete', 'forfeit', 'live', 'scheduled'] as const

export type EventStatsMatchStatus = typeof EVENT_STATS_MATCH_STATUSES[number]

export const EVENT_STATS_RESULTS = ['W', 'D', 'L'] as const

export type EventStatsResult = typeof EVENT_STATS_RESULTS[number]

export const EVENT_CAP_FLAG_REASONS = [
    'no_runs',
    'too_few_runs',
    'mixed_servers',
    'same_second_decider',
    'run_used_elsewhere',
    'no_window',
] as const

export type EventCapFlagReason = typeof EVENT_CAP_FLAG_REASONS[number]

export interface EventRunServer {
    id: string
    name: string
    region: string | null
}

export interface EventRunMember {
    user: string
    alias: string | null
    cap_id: string
    cap_time_seconds: number
}

export interface EventRun {
    team_run_id: string | null
    team_cap_id: string | null
    team_time_seconds: number
    completed_at: string
    server: EventRunServer | null
    members: EventRunMember[]
    has_ghost: boolean
    has_demo: boolean
}

export interface EventStatsMapRef {
    map: string
    display_name: string
}

export interface EventStatsStage {
    key: string
    name: string
    kind: EventStageKind
    status: EventStageStatus
}

export interface EventStatsTeamMember {
    user: string
    alias: string | null
}

export interface EventStatsFurthestStage {
    key: string
    name: string
    order: number
}

export interface EventStatsPathEntry {
    stage_key: string
    stage_name: string
    group: string | null
    finish: string
    advanced_to: string | null
}

export interface EventStatsWdl {
    w: number
    d: number
    l: number
}

export interface EventStatsCaps {
    for: number
    against: number
}

export interface EventStatsTeamRecord {
    matches: EventStatsWdl
    maps: EventStatsWdl
    caps: EventStatsCaps
}

export interface EventStatsFormEntry {
    result: EventStatsResult
    match_id: string
    opponent_id: string
}

export interface EventStatsRecordHeld extends EventStatsMapRef {
    run: EventRun
}

export interface EventStatsRecordsHeld {
    count: number
    maps: EventStatsRecordHeld[]
}

export interface EventStatsTeam {
    id: string
    name: string
    status: EventTeamStatus
    seed: number | null
    members: EventStatsTeamMember[]
    standing: EventStatsStanding
    furthest_stage: EventStatsFurthestStage
    path: EventStatsPathEntry[]
    record: EventStatsTeamRecord
    form: EventStatsFormEntry[]
    comebacks: number
    records_held: EventStatsRecordsHeld
}

export interface EventStatsTeamRun extends EventRun {
    team_id: string
}

export interface EventStatsMap extends EventStatsMapRef {
    played: number
    picks: number
    bans: number
    first_bans: number
    deciders: number
    picker_wins: number
    picker_games: number
    picker_win_rate: number | null
    fastest_run: EventStatsTeamRun | null
}

export interface EventStatsMostPicked extends EventStatsMapRef {
    picks: number
    played: number
}

export interface EventStatsMostBanned extends EventStatsMapRef {
    bans: number
    first_bans: number
}

export interface EventStatsFirstBan extends EventStatsMapRef {
    first_bans: number
    played: number
}

export interface EventStatsPicker {
    wins: number
    games: number
    rate: number
}

export interface EventStatsBestDefence {
    team_id: string
    caps_against: number
    maps: number
}

export interface EventStatsBiggestUpset {
    match_id: string
    winner_id: string
    loser_id: string
    winner_seed: number
    loser_seed: number
    seed_gap: number
    score: { winner: number; loser: number }
    stage_name: string
}

export interface EventStatsMostComebacks {
    team_id: string
    count: number
}

export interface EventStatsRecords {
    most_picked: EventStatsMostPicked | null
    most_banned: EventStatsMostBanned | null
    first_ban: EventStatsFirstBan | null
    picker: EventStatsPicker | null
    best_defence: EventStatsBestDefence | null
    biggest_upset: EventStatsBiggestUpset | null
    most_comebacks: EventStatsMostComebacks | null
}

export interface EventStats {
    published: boolean
    stage: string | null
    stages: EventStatsStage[]
    teams: EventStatsTeam[]
    maps: EventStatsMap[]
    records: EventStatsRecords
}

export interface EventTeamMapRank {
    rank: number
    of: number
}

export interface EventTeamStatsOpponent {
    id: string
    name: string
    seed: number | null
    members: EventStatsTeamMember[]
}

export interface EventTeamStatsPickBanStep extends EventStatsMapRef {
    index: number
    action: PickBanStepAction
    segment: PickBanSegment
    team_id: string | null
}

export interface EventTeamStatsVeto {
    outcome: VetoOutcome
    vetoed_by_team_id: string | null
}

export interface EventTeamStatsPickBan {
    steps: EventTeamStatsPickBanStep[]
    veto: EventTeamStatsVeto | null
    side_chooser_team_id: string | null
}

export interface EventTeamStatsMap extends EventStatsMapRef {
    ordinal: number
    kind: EventMapKind
    picked_by: string | null
    played: boolean
    caps_for: number | null
    caps_against: number | null
    result: EventStatsResult | null
    runs_for: EventRun[]
    runs_against: EventRun[]
    unrecorded_for: number
    unrecorded_against: number
}

export interface EventTeamStatsMatch {
    id: string
    stage_key: string
    stage_name: string
    group: string | null
    round_label: string | null
    status: EventStatsMatchStatus
    scheduled_at: string | null
    opponent: EventTeamStatsOpponent | null
    own_side: SideColor | null
    score: EventStatsCaps | null
    result: EventStatsResult | null
    pick_ban: EventTeamStatsPickBan | null
    maps: EventTeamStatsMap[]
}

export interface EventTeamMapProfileRow extends EventStatsMapRef {
    picked: number
    banned_by: number
    banned_against: number
    played: number
    w: number
    d: number
    l: number
    caps_for: number
    caps_against: number
    best_run: EventRun | null
    best_rank: EventTeamMapRank | null
}

export interface EventTeamRun extends EventRun, EventStatsMapRef {
    match_id: string
    stage_key: string
    stage_name: string
    opponent_id: string
}

export interface EventTeamStats {
    team: EventStatsTeam
    matches: EventTeamStatsMatch[]
    map_profile: EventTeamMapProfileRow[]
    runs: EventTeamRun[]
}

export interface EventCapReviewTeam {
    id: string
    name: string
}

export interface EventCapReviewDetail {
    side: EventSide
    found: number
    expected: number
}

export interface EventCapReviewWindow {
    from: string
    to: string
}

export interface EventCapReviewItem extends EventStatsMapRef {
    match_id: string
    stage_key: string
    round_label: string | null
    team_a: EventCapReviewTeam
    team_b: EventCapReviewTeam
    ordinal: number
    expected: { a: number; b: number }
    linked: { a: number; b: number }
    reason: EventCapFlagReason
    detail: EventCapReviewDetail | null
    window: EventCapReviewWindow | null
}

export interface EventCapReview {
    items: EventCapReviewItem[]
}

export interface EventMatchMapInput {
    ordinal?: number
    map?: string | null
    kind?: EventMapKind
    picked_by?: EventSide | null
    caps_a?: number | null
    caps_b?: number | null
    deaths_a?: number | null
    deaths_b?: number | null
    winner_side?: EventMapOutcome | null
    started_at?: string | null
    ended_at?: string | null
    notes?: string | null
}

export interface EventMatchInput {
    stage_key?: string
    group_id?: string | null
    team_a_id?: string | null
    team_b_id?: string | null
    slot_a_label?: string | null
    slot_b_label?: string | null
    round_no?: number
    round_label?: string | null
    ordinal?: number
    best_of?: number
    caps_to_win?: number
    mode?: EventMatchMode
    status?: EventMatchStatus
    scheduled_at?: string | null
    stream_url?: string | null
    notes?: string | null
    published?: boolean
    red_team_id?: string | null
}

export interface EventDrawOptions {
    dryRun?: boolean
    force?: boolean
    seed?: number
}

function eventDrawQuery(options: EventDrawOptions = {}): string {
    const usp = new URLSearchParams()
    if (options.dryRun) usp.set('dry_run', '1')
    if (options.force) usp.set('force', '1')
    if (options.seed !== undefined) usp.set('seed', String(options.seed))
    const qs = usp.toString()
    return qs ? `?${qs}` : ''
}

function eventPath(slug: string, suffix = ''): string {
    return `/tournaments/${encodeURIComponent(slug)}${suffix}`
}

export async function fetchEventBracket(accessToken: string, slug: string, signal?: AbortSignal): Promise<EventBracket> {
    return apiGet<EventBracket>(eventPath(slug, '/bracket'), { token: accessToken, signal })
}

export async function fetchEventMatch(accessToken: string, slug: string, matchId: string, signal?: AbortSignal): Promise<EventMatch> {
    const data = await apiGet<{ match: EventMatch }>(eventPath(slug, `/matches/${encodeURIComponent(matchId)}`), { token: accessToken, signal })
    return data.match
}

function eventStageQuery(stage?: string | null): string {
    return stage ? `?${new URLSearchParams({ stage }).toString()}` : ''
}

export async function fetchEventStats(accessToken: string, slug: string, stage?: string | null, signal?: AbortSignal): Promise<EventStats> {
    return apiGet<EventStats>(eventPath(slug, `/stats${eventStageQuery(stage)}`), { token: accessToken, signal })
}

export async function fetchEventTeamStats(
    accessToken: string,
    slug: string,
    teamId: string,
    stage?: string | null,
    signal?: AbortSignal,
): Promise<EventTeamStats> {
    return apiGet<EventTeamStats>(eventPath(slug, `/teams/${encodeURIComponent(teamId)}/stats${eventStageQuery(stage)}`), { token: accessToken, signal })
}

export async function fetchEventCapReview(accessToken: string, slug: string, stage?: string | null, signal?: AbortSignal): Promise<EventCapReviewItem[]> {
    const data = await apiGet<EventCapReview>(eventPath(slug, `/admin/caps/review${eventStageQuery(stage)}`), { token: accessToken, signal })
    return data.items ?? []
}

export async function fetchEventFormats(accessToken: string, signal?: AbortSignal): Promise<EventFormatTemplate[]> {
    const data = await apiGet<{ items: EventFormatTemplate[] }>('/tournaments/formats', { token: accessToken, signal })
    return data.items ?? []
}

export async function fetchEventFormat(accessToken: string, formatSlug: string, signal?: AbortSignal): Promise<EventFormatTemplate> {
    const data = await apiGet<{ format: EventFormatTemplate }>(`/tournaments/formats/${encodeURIComponent(formatSlug)}`, { token: accessToken, signal })
    return data.format
}

export interface EventFormatInput {
    slug?: string
    name?: string
    summary?: string | null
    is_public?: boolean
    spec?: EventFormatSpec
}

export async function createEventFormat(accessToken: string, input: EventFormatInput): Promise<EventFormatTemplate> {
    const data = await apiGet<{ format: EventFormatTemplate }>('/tournaments/formats', { token: accessToken, method: 'POST', body: input })
    return data.format
}

export async function updateEventFormat(accessToken: string, formatSlug: string, input: EventFormatInput): Promise<EventFormatTemplate> {
    const data = await apiGet<{ format: EventFormatTemplate }>(`/tournaments/formats/${encodeURIComponent(formatSlug)}`, { token: accessToken, method: 'PATCH', body: input })
    return data.format
}

export async function deleteEventFormat(accessToken: string, formatSlug: string): Promise<{ deleted: boolean }> {
    return apiGet(`/tournaments/formats/${encodeURIComponent(formatSlug)}`, { token: accessToken, method: 'DELETE' })
}

export async function setEventFormat(accessToken: string, slug: string, input: { format_slug?: string; spec?: EventFormatSpec }): Promise<EventBracket> {
    return apiGet<EventBracket>(eventPath(slug, '/admin/format'), { token: accessToken, method: 'PUT', body: input })
}

export async function updateEventFormatSpec(accessToken: string, slug: string, spec: EventFormatSpec, keepTemplate = false): Promise<EventBracket> {
    return apiGet<EventBracket>(eventPath(slug, '/admin/format'), { token: accessToken, method: 'PATCH', body: { spec, keep_template: keepTemplate } })
}

export async function setEventBracketPublished(accessToken: string, slug: string, published: boolean): Promise<EventBracket> {
    return apiGet<EventBracket>(eventPath(slug, '/admin/bracket'), { token: accessToken, method: 'PATCH', body: { published } })
}

export async function setEventSeeds(accessToken: string, slug: string, seeds: Array<{ team_id: string; seed: number | null }>): Promise<Array<EventBracketTeamRef & { team_id: string }>> {
    const data = await apiGet<{ items: Array<EventBracketTeamRef & { team_id: string }> }>(eventPath(slug, '/admin/seeds'), { token: accessToken, method: 'PUT', body: { seeds } })
    return data.items ?? []
}

export async function updateEventStage(accessToken: string, slug: string, stageKey: string, input: { name?: string; status?: EventStageStatus; published?: boolean }): Promise<EventBracket> {
    return apiGet<EventBracket>(eventPath(slug, `/admin/stages/${encodeURIComponent(stageKey)}`), { token: accessToken, method: 'PATCH', body: input })
}

export async function generateEventStage(accessToken: string, slug: string, stageKey: string, options: EventDrawOptions = {}): Promise<EventStageDraw> {
    return apiGet<EventStageDraw>(eventPath(slug, `/admin/stages/${encodeURIComponent(stageKey)}/generate${eventDrawQuery(options)}`), { token: accessToken, method: 'POST' })
}

export async function generateEventRound(accessToken: string, slug: string, stageKey: string, options: EventDrawOptions = {}): Promise<EventStageDraw> {
    return apiGet<EventStageDraw>(eventPath(slug, `/admin/stages/${encodeURIComponent(stageKey)}/rounds${eventDrawQuery(options)}`), { token: accessToken, method: 'POST' })
}

export async function resetEventStage(accessToken: string, slug: string, stageKey: string): Promise<EventBracket> {
    return apiGet<EventBracket>(eventPath(slug, `/admin/stages/${encodeURIComponent(stageKey)}`), { token: accessToken, method: 'DELETE' })
}

export async function updateEventGroup(accessToken: string, slug: string, groupId: string, input: { name?: string; team_ids?: string[] }): Promise<EventBracket> {
    return apiGet<EventBracket>(eventPath(slug, `/admin/groups/${encodeURIComponent(groupId)}`), { token: accessToken, method: 'PATCH', body: input })
}

export async function createEventMatch(accessToken: string, slug: string, input: EventMatchInput): Promise<EventMatch> {
    const data = await apiGet<{ match: EventMatch }>(eventPath(slug, '/admin/matches'), { token: accessToken, method: 'POST', body: input })
    return data.match
}

export async function updateEventMatch(accessToken: string, slug: string, matchId: string, input: EventMatchInput): Promise<EventMatch> {
    const data = await apiGet<{ match: EventMatch }>(eventPath(slug, `/admin/matches/${encodeURIComponent(matchId)}`), { token: accessToken, method: 'PATCH', body: input })
    return data.match
}

export async function deleteEventMatch(accessToken: string, slug: string, matchId: string): Promise<{ id: string; deleted: boolean }> {
    return apiGet(eventPath(slug, `/admin/matches/${encodeURIComponent(matchId)}`), { token: accessToken, method: 'DELETE' })
}

export async function setEventMatchResult(accessToken: string, slug: string, matchId: string, input: { maps?: EventMatchMapInput[]; forfeit_winner?: EventSide | null }): Promise<EventMatch> {
    const data = await apiGet<{ match: EventMatch }>(eventPath(slug, `/admin/matches/${encodeURIComponent(matchId)}/result`), { token: accessToken, method: 'PUT', body: input })
    return data.match
}

export async function clearEventMatchResult(accessToken: string, slug: string, matchId: string): Promise<EventMatch> {
    const data = await apiGet<{ match: EventMatch }>(eventPath(slug, `/admin/matches/${encodeURIComponent(matchId)}/result`), { token: accessToken, method: 'DELETE' })
    return data.match
}

export async function fetchEventCapCandidates(
    accessToken: string,
    slug: string,
    matchId: string,
    params: { map?: string | null; from?: string | null; to?: string | null } = {},
    signal?: AbortSignal,
): Promise<EventCapCandidate[]> {
    const usp = new URLSearchParams()
    if (params.map) usp.set('map', params.map)
    if (params.from) usp.set('from', params.from)
    if (params.to) usp.set('to', params.to)
    const qs = usp.toString()
    const data = await apiGet<{ items: EventCapCandidate[] }>(
        eventPath(slug, `/admin/matches/${encodeURIComponent(matchId)}/cap-candidates${qs ? `?${qs}` : ''}`),
        { token: accessToken, signal },
    )
    return data.items ?? []
}

export async function linkEventMatchMapCaps(
    accessToken: string,
    slug: string,
    matchId: string,
    ordinal: number,
    caps: Array<{ cap_id: string; side?: EventSide }>,
    keepCounts = false,
): Promise<EventMatch> {
    const data = await apiGet<{ match: EventMatch }>(
        eventPath(slug, `/admin/matches/${encodeURIComponent(matchId)}/maps/${ordinal}/caps`),
        { token: accessToken, method: 'PUT', body: { caps, keep_counts: keepCounts } },
    )
    return data.match
}

export interface ScheduleBookedMatch {
    match_id: string
    starts_at: string
    ends_at: string
}

export interface ScheduleMatchTeamRef extends EventBracketTeamRef {
    booked: ScheduleBookedMatch[]
}

export interface ScheduleMatchDetail extends Omit<EventMatch, 'team_a' | 'team_b'> {
    team_a: ScheduleMatchTeamRef | null
    team_b: ScheduleMatchTeamRef | null
}

export interface ScheduleEntryDetail {
    tournament: { id: string; slug: string; name: string }
    match: ScheduleMatchDetail
    slot_window: ResolvedWindow
    schedulable: boolean
    reason: string | null
    whose_turn: string | null
    proposal: ScheduleProposal | null
}

export async function fetchMatchSchedule(
    accessToken: string, slug: string, matchId: string, signal?: AbortSignal,
): Promise<ScheduleEntryDetail> {
    const data = await apiGet<{ schedule: ScheduleEntryDetail }>(
        eventPath(slug, `/matches/${encodeURIComponent(matchId)}/schedule`),
        { token: accessToken, signal },
    )
    return data.schedule
}

export interface ProposeMatchSlotsInput {
    team_id?: string
    note?: string | null
    slots: string[]
}

export async function proposeMatchSlots(
    accessToken: string, slug: string, matchId: string, input: ProposeMatchSlotsInput,
): Promise<ScheduleEntryDetail> {
    const data = await apiGet<{ schedule: ScheduleEntryDetail }>(
        eventPath(slug, `/matches/${encodeURIComponent(matchId)}/proposal`),
        { token: accessToken, method: 'POST', body: input },
    )
    return data.schedule
}

export async function withdrawMatchProposal(accessToken: string, slug: string, matchId: string): Promise<ScheduleEntryDetail> {
    const data = await apiGet<{ schedule: ScheduleEntryDetail }>(
        eventPath(slug, `/matches/${encodeURIComponent(matchId)}/proposal`),
        { token: accessToken, method: 'DELETE' },
    )
    return data.schedule
}

export interface AcceptMatchProposalInput {
    team_id?: string
    slot_index: number
}

export async function acceptMatchProposal(
    accessToken: string, slug: string, matchId: string, input: AcceptMatchProposalInput,
): Promise<ScheduleEntryDetail> {
    const data = await apiGet<{ schedule: ScheduleEntryDetail }>(
        eventPath(slug, `/matches/${encodeURIComponent(matchId)}/proposal/accept`),
        { token: accessToken, method: 'POST', body: input },
    )
    return data.schedule
}

// ---------------------------------------------------------------- predictions

export type PredictionMarketStatus = 'open' | 'closed' | 'resolved' | 'settled' | 'voided'
export type PredictionOutcome = 'a' | 'b' | 'draw' | 'void'
/**
 * What you can back. Deliberately NOT the shared `EventSide`, which the bracket
 * also uses and where a draw is a result rather than a thing to pick.
 */
export type PredictionSide = 'a' | 'draw' | 'b'
/** A number per outcome. `Record` is taken in this file by the cap record type. */
export interface PredictionBoard {
    a?: number
    draw?: number
    b?: number
}
export type PredictionPositionStatus = 'open' | 'won' | 'lost' | 'refunded'
export type PredictionOverride = 'open' | 'closed' | 'void'

export interface PredictionConfig {
    enabled: boolean
    initial_grant?: number
    min_stake?: number
    max_stake_pct?: number
    liquidity_b?: number
    settlement_hold_minutes?: number
    roster_bets_allowed?: boolean
    void_on_result_while_open?: boolean
    /** Markets still run while this is on; it only gates who can see them. */
    staff_only?: boolean
    /**
     * Opening odds are set server-side from the seeding and from results so far.
     * The ratings behind them are never sent to a client and there is no field
     * here for one; these settings only say how the server should behave.
     */
    rating_enabled?: boolean
    rating_base?: number
    rating_spread?: number
    rating_scale?: number
    rating_k?: number
    prior_weight?: number
    price_floor?: number
    reanchor_open_markets?: boolean
    updated_at?: string | null
}

export interface PredictionPosition {
    id: string
    market_id: string
    side: PredictionSide
    stake: number
    shares: number
    payout: number
    bet_count: number
    status: PredictionPositionStatus
    created_at?: string | null
}

export interface PredictionMarket {
    id: string
    match_id: string | null
    stage_id: string | null
    status: PredictionMarketStatus
    outcome: PredictionOutcome | null
    /** Whether this match can finish level, and so whether the draw is backable. */
    draws_allowed: boolean
    price_a: number
    price_b: number
    /** Null on a match that cannot be drawn. */
    price_draw: number | null
    /**
     * What the market opened at, before anybody predicted on it. Prices move as
     * predictions come in AND when a team's later matches are re-priced, so this
     * is the only way to show that a market has drifted.
     */
    opening_price_a?: number | null
    opening_price_b?: number | null
    opening_price_draw?: number | null
    pool_stake: number
    position_count: number
    liquidity_b: number
    manual_override: PredictionOverride | null
    closed_at: string | null
    resolved_at: string | null
    settles_at: string | null
    settled_at: string | null
    /** Plain-English "why nobody won", present only on a refund. */
    outcome_reason?: string | null
    result_key?: string | null
    team_a?: EventBracketTeamRef | null
    team_b?: EventBracketTeamRef | null
    your_position: PredictionPosition | null
    match?: {
        id: string
        round_no: number | null
        round_label: string | null
        ordinal: number | null
        status: EventMatchStatus
        scheduled_at: string | null
        best_of: number | null
        score_a: number | null
        score_b: number | null
    }
}

export interface PredictionWallet {
    id: string
    user_id: string
    /** Resolved server-side: the cap is a share of this player's net worth. */
    max_stake: number
    balance: number
    staked: number
    net_worth: number
    granted: number
    profit: number
    bets_placed: number
    positions_won: number
    positions_lost: number
    positions_refunded: number
    rank: number | null
}

export interface PredictionStageRef {
    id: string
    stage_key: string
    name: string
    kind: string
    ordinal: number
}

export interface PredictionsOverview {
    enabled: boolean
    /** Enabled but unpublished means configured with nothing to price yet. */
    bracket_published?: boolean
    config: PredictionConfig
    stages: PredictionStageRef[]
    markets: PredictionMarket[]
    wallet: PredictionWallet | null
}

export interface PredictionQuote {
    side: PredictionSide
    stake: number
    shares: number
    payout: number
    avg_price: number
    price_before: number
    price_after: number
    /** Every outcome's price, so the whole board can be shown moving at once. */
    board_before?: PredictionBoard
    board_after?: PredictionBoard
    remaining_allowance: number
}

export interface PredictionLedgerEntry {
    id: string
    kind: 'grant' | 'stake' | 'payout' | 'refund' | 'reversal'
    amount: number
    balance_after: number
    market_id: string | null
    settlement_seq: number | null
    note: string | null
    actor_id?: string | null
    created_at: string | null
}

export interface PredictionHeldPosition extends PredictionPosition {
    market: PredictionMarket
}

export interface PredictionWalletDetail {
    claimed: boolean
    wallet: PredictionWallet | null
    positions: PredictionHeldPosition[]
    ledger: PredictionLedgerEntry[]
}

export interface PredictionLeaderboardRow {
    rank: number
    user_id: string
    alias: string | null
    title: string | null
    tag: string | null
    balance: number
    staked: number
    net_worth: number
    profit: number
    bets_placed: number
    positions_won: number
    positions_lost: number
    positions_refunded: number
    pending: boolean
    pending_count: number
}

export interface PredictionLeaderboard {
    total: number
    items: PredictionLeaderboardRow[]
    your_rank: number | null
    projected?: boolean
}

export interface PredictionBetResult {
    bet: {
        id: string
        market_id: string
        position_id: string
        side: PredictionSide
        stake: number
        shares: number
        payout: number
        avg_price: number
        price_a_before: number
        price_a_after: number
        price_draw_before?: number | null
        price_draw_after?: number | null
        created_at: string | null
    }
    market: PredictionMarket
    wallet: PredictionWallet
    replayed: boolean
}

export interface PredictionEventAchievements {
    event: { key: string; name: string; finalised_at: string | null } | null
    ready_to_finalise?: boolean
    unfinished_markets?: number
    undecided_matches?: number
}

export interface PredictionAdminMarkets {
    items: PredictionMarket[]
    bracket_published?: boolean
    config: PredictionConfig
    achievements?: PredictionEventAchievements
}

export interface PredictionFinaliseResult {
    finalised: boolean
    already_finalised: boolean
    participants: number
    unlocks: number
    achievements?: PredictionEventAchievements
}

export type EventAchievementMeasureKind = 'coins' | 'signed_coins' | 'percent' | 'signed_percent' | 'count' | 'flag'

export interface EventAchievementStanding {
    value: number | null
    settled: number
    qualifies: boolean
    awarded: boolean
}

export interface EventAchievementPlayer extends EventAchievementStanding {
    user_id: string
    alias: string | null
    title: RawActiveTitle | null
}

export interface EventAchievementBoardEntry {
    code: string
    name: string
    description: string
    goal: string
    icon: string
    unit: string
    level: number
    title: RawActiveTitle | null
    unlocks_mid_event: boolean
    measure: { kind: EventAchievementMeasureKind; label: string | null }
    threshold: number
    min_settled: number | null
    awaiting_final: boolean
    names_hidden: boolean
    qualifying_count: number
    awarded_count: number
    qualifying: EventAchievementPlayer[]
    chasing: EventAchievementPlayer[]
    you: EventAchievementStanding | null
}

export interface EventAchievementBoard {
    event: AchievementEvent | null
    finalised: boolean
    participants: number
    achievements: EventAchievementBoardEntry[]
}

const PREDICTIONS_OFF: PredictionsOverview = {
    enabled: false,
    config: { enabled: false },
    stages: [],
    markets: [],
    wallet: null,
}

function predictionsPath(slug: string, suffix = ''): string {
    return `/tournaments/${encodeURIComponent(slug)}/predictions${suffix}`
}

export async function fetchEventPredictions(accessToken: string, slug: string, signal?: AbortSignal): Promise<PredictionsOverview> {
    return apiGetOr<PredictionsOverview>(predictionsPath(slug, '/'), PREDICTIONS_OFF, { token: accessToken, signal })
}

export async function fetchEventPredictionMarket(
    accessToken: string,
    slug: string,
    matchId: string,
    signal?: AbortSignal,
): Promise<{ market: PredictionMarket; price_history: PredictionPricePoint[] }> {
    return apiGet(predictionsPath(slug, `/markets/${encodeURIComponent(matchId)}`), { token: accessToken, signal })
}

/**
 * A point on a market's price line. `model` points are the odds moving with
 * nobody betting, because a team was re-rated by a result in some other match.
 */
export interface PredictionPricePoint {
    created_at: string | null
    price_a: number
    price_draw?: number | null
    source?: 'prediction' | 'model'
}

export async function fetchEventPredictionQuote(
    accessToken: string,
    slug: string,
    matchId: string,
    side: PredictionSide,
    stake: number,
    signal?: AbortSignal,
): Promise<PredictionQuote> {
    const usp = new URLSearchParams({ side, stake: String(stake) })
    return apiGet<PredictionQuote>(
        predictionsPath(slug, `/markets/${encodeURIComponent(matchId)}/quote?${usp.toString()}`),
        { token: accessToken, signal },
    )
}

export async function claimEventPredictionWallet(accessToken: string, slug: string): Promise<PredictionWallet> {
    const data = await apiGet<{ wallet: PredictionWallet }>(predictionsPath(slug, '/wallet'), { token: accessToken, method: 'POST' })
    return data.wallet
}

export async function fetchMyEventPredictions(accessToken: string, slug: string, signal?: AbortSignal): Promise<PredictionWalletDetail> {
    return apiGetOr<PredictionWalletDetail>(
        predictionsPath(slug, '/wallet'),
        { claimed: false, wallet: null, positions: [], ledger: [] },
        { token: accessToken, signal },
    )
}

export async function placeEventPredictionBet(
    accessToken: string,
    slug: string,
    matchId: string,
    input: { side: PredictionSide; stake: number; idempotency_key?: string; max_slippage?: number },
): Promise<PredictionBetResult> {
    return apiGet<PredictionBetResult>(
        predictionsPath(slug, `/markets/${encodeURIComponent(matchId)}/bets`),
        { token: accessToken, method: 'POST', body: input },
    )
}

export async function fetchEventPredictionLeaderboard(
    accessToken: string,
    slug: string,
    params: { limit?: number; offset?: number } = {},
    signal?: AbortSignal,
): Promise<PredictionLeaderboard> {
    const usp = new URLSearchParams()
    if (params.limit !== undefined) usp.set('limit', String(params.limit))
    if (params.offset !== undefined) usp.set('offset', String(params.offset))
    const qs = usp.toString()
    return apiGetOr<PredictionLeaderboard>(
        predictionsPath(slug, `/leaderboard${qs ? `?${qs}` : ''}`),
        { total: 0, items: [], your_rank: null },
        { token: accessToken, signal },
    )
}

export async function fetchEventPredictionConfig(accessToken: string, slug: string, signal?: AbortSignal): Promise<PredictionConfig> {
    const data = await apiGet<{ config: PredictionConfig }>(predictionsPath(slug, '/admin/config'), { token: accessToken, signal })
    return data.config
}

export async function updateEventPredictionConfig(accessToken: string, slug: string, input: Partial<PredictionConfig>): Promise<PredictionConfig> {
    const data = await apiGet<{ config: PredictionConfig }>(predictionsPath(slug, '/admin/config'), { token: accessToken, method: 'PUT', body: input })
    return data.config
}

export async function fetchEventPredictionAdminMarkets(accessToken: string, slug: string, signal?: AbortSignal): Promise<PredictionAdminMarkets> {
    return apiGetOr<PredictionAdminMarkets>(
        predictionsPath(slug, '/admin/markets'),
        { items: [], config: { enabled: false } },
        { token: accessToken, signal },
    )
}

export async function updateEventPredictionMarket(
    accessToken: string,
    slug: string,
    matchId: string,
    input: {
        override?: PredictionOverride | null
        settle_now?: boolean
        unvoid?: boolean
        liquidity_b?: number
    },
): Promise<PredictionMarket> {
    const data = await apiGet<{ market: PredictionMarket }>(
        predictionsPath(slug, `/admin/markets/${encodeURIComponent(matchId)}`),
        { token: accessToken, method: 'PATCH', body: input },
    )
    return data.market
}

export async function syncEventPredictions(accessToken: string, slug: string): Promise<{ changed: number }> {
    return apiGetOr<{ changed: number }>(predictionsPath(slug, '/admin/sync'), { changed: 0 }, { token: accessToken, method: 'POST' })
}

/**
 * Award the event's achievements off the final standings. One way — the titles it
 * grants are never revoked — so this uses apiGet, not apiGetOr: a refusal has to
 * reach the manager rather than being swallowed into a default.
 */
export async function finaliseEventPredictions(accessToken: string, slug: string): Promise<PredictionFinaliseResult> {
    return apiGet<PredictionFinaliseResult>(
        predictionsPath(slug, '/admin/finalise'),
        { token: accessToken, method: 'POST' },
    )
}

export async function fetchEventAchievementBoard(
    accessToken: string,
    slug: string,
    signal?: AbortSignal,
): Promise<EventAchievementBoard> {
    return apiGet<EventAchievementBoard>(predictionsPath(slug, '/achievements'), { token: accessToken, signal })
}

export interface PredictionFormEntry {
    match_id: string
    stage: string | null
    round_label: string | null
    opponent: string | null
    outcome: 'win' | 'loss' | 'draw' | null
    score: number | null
    opponent_score: number | null
    scheduled_at: string | null
}

export interface PredictionMapRecord {
    map: string
    played: number
    won: number
    lost: number
    caps_for: number
    caps_against: number
}

export interface PredictionTeamInsight {
    team_id: string
    name: string | null
    record: { win: number; loss: number; draw: number }
    form: PredictionFormEntry[]
    maps: PredictionMapRecord[]
}

export interface PredictionMatchup {
    available: boolean
    team_a?: PredictionTeamInsight | null
    team_b?: PredictionTeamInsight | null
    head_to_head?: {
        played: number
        record: { win: number; loss: number; draw: number }
        matches: PredictionFormEntry[]
    }
}

export interface UpcomingPredictionMarket extends PredictionMarket {
    tournament_slug: string
    tournament_name: string
}

export async function fetchEventPredictionInsights(
    accessToken: string,
    slug: string,
    matchId: string,
    signal?: AbortSignal,
): Promise<PredictionMatchup> {
    return apiGetOr<PredictionMatchup>(
        predictionsPath(slug, `/markets/${encodeURIComponent(matchId)}/insights`),
        { available: false },
        { token: accessToken, signal },
    )
}

/**
 * Open markets whose match starts inside `withinHours`, or started late within
 * the last hour. Unscheduled matches never appear.
 */
export async function fetchUpcomingPredictions(
    accessToken: string,
    params: { limit?: number; withinHours?: number } = {},
    signal?: AbortSignal,
): Promise<UpcomingPredictionMarket[]> {
    const usp = new URLSearchParams()
    usp.set('limit', String(params.limit ?? 4))
    usp.set('within_hours', String(params.withinHours ?? 3))
    const data = await apiGetOr<{ items: UpcomingPredictionMarket[] }>(
        `/me/predictions/upcoming?${usp.toString()}`,
        { items: [] },
        { token: accessToken, signal },
    )
    return data.items ?? []
}

export interface PredictionLedgerRow extends PredictionLedgerEntry {
    user_id: string | null
    alias: string | null
    /** Who was in the request that moved the coins; null means the scheduler. */
    actor_alias: string | null
    market: {
        match_id: string | null
        team_a: string | null
        team_b: string | null
        round_label: string | null
        status: string
    } | null
}

export interface PredictionPositionsResponse {
    /** False while the market is open — stakes are held back until it closes. */
    visible: boolean
    reason?: string
    items: PredictionBacker[]
    /** Keyed by the outcomes this market offers, so `draw` is absent on a knockout. */
    totals: PredictionBoard
}

export interface PredictionBacker extends PredictionPosition {
    user_id: string
    alias: string | null
    title: ActiveTitle | null
    tag: string | null
}

export async function fetchEventPredictionPositions(
    accessToken: string,
    slug: string,
    matchId: string,
    signal?: AbortSignal,
): Promise<PredictionPositionsResponse> {
    return apiGetOr<PredictionPositionsResponse>(
        predictionsPath(slug, `/markets/${encodeURIComponent(matchId)}/positions`),
        { visible: false, items: [], totals: {} },
        { token: accessToken, signal },
    )
}

export async function fetchEventPredictionLedger(
    accessToken: string,
    slug: string,
    params: { limit?: number; offset?: number; kind?: string } = {},
    signal?: AbortSignal,
): Promise<{ total: number; items: PredictionLedgerRow[] }> {
    const usp = new URLSearchParams()
    if (params.limit !== undefined) usp.set('limit', String(params.limit))
    if (params.offset !== undefined) usp.set('offset', String(params.offset))
    if (params.kind) usp.set('kind', params.kind)
    const qs = usp.toString()
    return apiGetOr<{ total: number; items: PredictionLedgerRow[] }>(
        predictionsPath(slug, `/admin/ledger${qs ? `?${qs}` : ''}`),
        { total: 0, items: [] },
        { token: accessToken, signal },
    )
}

export type PickBanActor = 'A' | 'B'

export type PickBanSequenceAction = 'ban' | 'pick'

export type PickBanPresetId = 'bo4_picks' | 'bo4_ban_pick' | 'bo3_ban_pick' | 'bo5_ban_pick' | 'bo7_ban_pick'

export const PICK_BAN_PRESET_IDS: PickBanPresetId[] = ['bo4_picks', 'bo4_ban_pick', 'bo3_ban_pick', 'bo5_ban_pick', 'bo7_ban_pick']

export interface PickBanSequenceStep {
    actor: PickBanActor
    action: PickBanSequenceAction
}

export interface PickBanSequence {
    steps: PickBanSequenceStep[]
    ban_down: boolean
    ban_down_order?: PickBanActor[]
}

export const PICK_BAN_EXCLUSION_MODES = ['auto', 'choice'] as const

export type PickBanExclusionMode = typeof PICK_BAN_EXCLUSION_MODES[number]

export interface PickBanExclusionRule {
    tag: string
    min_pre_cup_seed: number
    mode?: PickBanExclusionMode
}

export interface PickBanPacing {
    intro: number
    spotlight: number
    ban_down_spotlight: number
    decider_spotlight: number
}

export interface PickBanContractPacing extends PickBanPacing {
    side_spotlight: number
    veto_spotlight: number
}

export interface PickBanBlock {
    preset_id: PickBanPresetId | null
    sequence: PickBanSequence
    exclusions: PickBanExclusionRule[]
    pacing: PickBanPacing
}

export interface PickBanCounts {
    lettered_picks: number
    lettered_bans: number
    maps_yielded: number
    full_sequence_minimum: number
    absolute_minimum: number
}

export type PickBanPoolSizeStatus = 'full_sequence' | 'bans_dropped' | 'too_small'

export interface PickBanPoolSize {
    size: number
    status: PickBanPoolSizeStatus
}

export interface PickBanPoolStatus {
    normal: PickBanPoolSize
    exempt: PickBanPoolSize | null
}

export interface PickBanPoolMap {
    map: string
    tags: string[]
    screenshot_version: string | null
}

export interface PickBanStageConfig {
    key: string
    name: string
    best_of: number
    pick_ban: PickBanBlock | null
    counts: PickBanCounts | null
    sequence_mismatch: boolean
    pool: PickBanPoolMap[]
    pool_status: PickBanPoolStatus | null
}

export interface PickBanConfig {
    stages: PickBanStageConfig[]
}

export interface PickBanPoolEntryInput {
    map: string
    tags: string[]
}

export interface PickBanStagePoolEntry extends PickBanPoolEntryInput {
    ordinal: number
}

export type PickBanStageConfigInput =
    | { preset_id: PickBanPresetId; exclusions?: PickBanExclusionRule[]; pacing?: Partial<PickBanPacing> }
    | { sequence: PickBanSequence; exclusions?: PickBanExclusionRule[]; pacing?: Partial<PickBanPacing> }

export async function fetchPickBanConfig(accessToken: string | undefined, slug: string, signal?: AbortSignal): Promise<PickBanConfig> {
    const data = await apiGetOr<PickBanConfig>(eventPath(slug, '/pick-ban/config'), { stages: [] }, { token: accessToken, signal })
    return { stages: data.stages ?? [] }
}

export async function setPickBanStageConfig(accessToken: string, slug: string, stageKey: string, input: PickBanStageConfigInput): Promise<{ stage_key: string; pick_ban: PickBanBlock | null }> {
    return apiGet(eventPath(slug, `/admin/pick-ban/stages/${encodeURIComponent(stageKey)}/config`), { token: accessToken, method: 'PUT', body: input })
}

export async function setPickBanStagePool(accessToken: string, slug: string, stageKey: string, pool: PickBanPoolEntryInput[]): Promise<{ stage_key: string; pool: PickBanStagePoolEntry[] }> {
    return apiGet(eventPath(slug, `/admin/pick-ban/stages/${encodeURIComponent(stageKey)}/pool`), { token: accessToken, method: 'PUT', body: { pool } })
}

export async function copyPickBanStagePool(accessToken: string, slug: string, stageKey: string, fromStageKey: string): Promise<{ stage_key: string; pool: PickBanStagePoolEntry[] }> {
    return apiGet(eventPath(slug, `/admin/pick-ban/stages/${encodeURIComponent(stageKey)}/pool/copy`), { token: accessToken, method: 'POST', body: { from_stage_key: fromStageKey } })
}

export type PickBanSide = 'team_a' | 'team_b'

export type PickBanSessionStatus = 'none' | 'lobby' | 'running' | 'paused' | 'complete' | 'cancelled' | 'voided'

export type PickBanPhase = 'lobby' | 'intro' | 'awaiting' | 'spotlight' | 'paused' | 'complete' | 'cancelled' | 'voided'

export const PICK_BAN_SIDE_PHASES = ['side_choice', 'side_spotlight'] as const

export type PickBanSidePhase = typeof PICK_BAN_SIDE_PHASES[number]

export const PICK_BAN_VETO_PHASES = ['veto_choice', 'veto_spotlight'] as const

export type PickBanVetoPhase = typeof PICK_BAN_VETO_PHASES[number]

export type PickBanContractPhase = PickBanPhase | PickBanVetoPhase | PickBanSidePhase

export const SIDE_COLORS = ['red', 'blue'] as const

export type SideColor = typeof SIDE_COLORS[number]

export const MATCH_SIDE_SOURCES = ['step0', 'admin', 'caster', 'backfill'] as const

export type MatchSideSource = typeof MATCH_SIDE_SOURCES[number]

export interface MatchSideStatus {
    confirmed: boolean
    source: MatchSideSource | null
}

export interface MatchSides {
    red_team_id: string
    blue_team_id: string
    a_match_side: EventSide
    confirmed: boolean
    source: MatchSideSource
}

export interface MatchSidesBody {
    red_team_id: string
}

export const MATCH_SIDES_ERROR_CODES = ['not_authorized', 'pick_ban_in_progress', 'invalid_side'] as const

export type MatchSidesErrorCode = typeof MATCH_SIDES_ERROR_CODES[number]

export const STREAM_SIDE_BLOCKED_REASONS = ['pick_ban_in_progress'] as const

export type StreamSideBlockedReason = typeof STREAM_SIDE_BLOCKED_REASONS[number]

export interface StreamSideControls {
    can_swap: boolean
    blocked_reason: StreamSideBlockedReason | null
}

export const PICK_BAN_CONTRACT_CHOOSER_REASONS = [
    'direct_qualifier',
    'lower_playoff_record',
    'lower_group_placing',
    'lower_pre_cup_seed',
    'admin',
] as const

export type PickBanContractChooserReason = typeof PICK_BAN_CONTRACT_CHOOSER_REASONS[number]

export const PICK_BAN_CHOOSER_REASONS = PICK_BAN_CONTRACT_CHOOSER_REASONS

export interface PickBanPlayoffRecord {
    wins: number
    losses: number
}

export interface PickBanChooserBasis {
    chooser: number | PickBanPlayoffRecord
    other: number | PickBanPlayoffRecord
}

export interface PickBanSideCardStep {
    n: number
    action: PickBanSequenceAction
    segment: PickBanSegment
}

export interface PickBanSideCard {
    color: SideColor
    letter: PickBanActor
    steps: PickBanSideCardStep[]
}

export interface PickBanSideBlock {
    red: PickBanSide | null
    source: MatchSideSource | null
    confirmed: boolean
    set_at: string | null
    changed_mid_veto: boolean
    chooser: PickBanSide | null
    chooser_reason: PickBanContractChooserReason | null
    chooser_basis?: PickBanChooserBasis | null
    cards: PickBanSideCard[]
}

export interface PickBanSideCommandBody {
    choice: SideColor
    version: number
}

export interface PickBanSideChooserBody {
    side: PickBanSide
    version: number
}

export interface PickBanSetSidesBody {
    red: PickBanSide
    version: number
}

export const PICK_BAN_VETO_CHOICES = ['veto', 'play'] as const

export type VetoChoice = typeof PICK_BAN_VETO_CHOICES[number]

export const PICK_BAN_VETO_OUTCOMES = ['vetoed', 'played'] as const

export type VetoOutcome = typeof PICK_BAN_VETO_OUTCOMES[number]

export interface PickBanVetoPoolSizes {
    vetoed: number
    played: number
}

export interface PickBanVeto {
    active: boolean
    tag: string
    min_pre_cup_seed: number
    maps: string[]
    eligible: PickBanSide[]
    choices: { team_a?: VetoChoice | null; team_b?: VetoChoice | null }
    outcome: VetoOutcome | null
    vetoed_by: PickBanSide | null
    pool_sizes: PickBanVetoPoolSizes
    resolved_at: string | null
    reveal_at: string | null
}

export interface PickBanVetoCommandBody {
    choice: VetoChoice
    version: number
}

export interface PickBanVetoForTeamBody {
    side: PickBanSide
    choice: VetoChoice
    version: number
}

export type PickBanSegment = 'lettered' | 'ban_down' | 'decider'

export type PickBanStepAction = PickBanSequenceAction | 'decider'

export type PickBanBlockingReason =
    | 'teams_not_decided'
    | 'side_chooser_undetermined'
    | 'pre_cup_seed_missing'
    | 'sequence_mismatch'
    | 'pool_too_small'
    | 'results_present'
    | 'match_finished'

export const PICK_BAN_SIDE_ERROR_CODES = ['side_choice_active', 'side_not_open'] as const

export type PickBanSideErrorCode = typeof PICK_BAN_SIDE_ERROR_CODES[number]

export const PICK_BAN_VETO_ERROR_CODES = ['veto_not_open', 'already_chosen', 'veto_choice_active'] as const

export type PickBanVetoErrorCode = typeof PICK_BAN_VETO_ERROR_CODES[number]

export const MATCH_EDITOR_SIDE_ERROR_CODES = ['side_locked'] as const

export type MatchEditorSideErrorCode = typeof MATCH_EDITOR_SIDE_ERROR_CODES[number]

export const PICK_BAN_ERROR_CODES = [
    'not_authorized',
    'not_your_turn',
    'plays_in_match',
    'session_exists',
    'teams_not_decided',
    'pre_cup_seed_missing',
    'sequence_mismatch',
    'pool_too_small',
    'results_present',
    'match_finished',
    'intro_active',
    'spotlight_active',
    'paused',
    'map_unavailable',
    'version_conflict',
    'invalid_request',
    'no_session',
    'match_live',
    'wrong_status',
    'nothing_to_undo',
    'side_chooser_undetermined',
    ...PICK_BAN_SIDE_ERROR_CODES,
    ...PICK_BAN_VETO_ERROR_CODES,
] as const

export type PickBanErrorCode = typeof PICK_BAN_ERROR_CODES[number]

export function pickBanErrorCode(error: unknown): PickBanErrorCode | null {
    if (!(error instanceof ApiError) || !error.reason) return null
    return (PICK_BAN_ERROR_CODES as readonly string[]).includes(error.reason) ? error.reason as PickBanErrorCode : null
}

export interface PickBanUserRef {
    id: string
    display_name: string
}

export interface PickBanPlanStep {
    index: number
    segment: PickBanSegment
    actor: PickBanActor | null
    action: PickBanStepAction
    map_number: number | null
    side: PickBanSide | null
    map: string | null
    acted_by: PickBanUserRef | null
    acted_by_admin: boolean
    automatic: boolean
    at: string | null
    reveal_at: string | null
}

export interface PickBanExclusionTrigger {
    side: PickBanSide
    team_id: string
    pre_cup_seed: number
}

export interface PickBanExclusion extends PickBanExclusionRule {
    triggered_by: PickBanExclusionTrigger[]
    vetoed_by?: PickBanSide | null
}

export interface PickBanPoolCard extends PickBanPoolMap {
    excluded: boolean
    exclusion: PickBanExclusion | null
    pending_choice?: boolean
}

export interface PickBanMember {
    id: string
    display_name: string
    avatar: string
    title: RawActiveTitle | null
    captain: boolean
    acting_captain: boolean
    online: boolean
}

export interface PickBanTeam {
    id: string
    side: PickBanSide
    name: string
    stage_seed: number | null
    pre_cup_seed: number | null
    ab: PickBanActor | null
    members: PickBanMember[]
}

export interface PickBanReady extends PickBanUserRef {
    at: string
}

export interface PickBanSelectionPreview {
    side: PickBanSide
    map: string
    at: string
}

export interface PickBanMatchRef {
    id: string
    stage_key: string
    stage_name: string
    round_no: number | null
    round_label: string | null
    best_of: number
    status: string
    scheduled_at: string | null
}

export interface PickBanSessionSequence extends PickBanSequence {
    preset_id: PickBanPresetId | null
    from_stage_key: string | null
}

export interface PickBanViewer {
    side: PickBanSide | null
    roster_captain: boolean
}

export interface PickBanCapabilities {
    can_manage: boolean
    acting_side: PickBanSide | null
    can_ready: boolean
    can_choose_side: boolean
    can_lock_now: boolean
    can_veto?: boolean
}

export type PickBanWarning = string | { code?: string | null; message?: string | null }

export interface PickBanSkippedBanRef {
    actor: PickBanActor
    before_index: number
}

export interface PickBanFinalMap {
    map_number: number
    map: string
    side: PickBanSide | null
    decider: boolean
}

export interface PickBanState {
    id: string | null
    status: PickBanSessionStatus
    phase: PickBanPhase | null
    phase_ends_at: string | null
    intro_ends_at: string | null
    spotlight_ends_at: string | null
    version: number
    server_now: string
    match: PickBanMatchRef
    sequence: PickBanSessionSequence | null
    plan: PickBanPlanStep[]
    current_plan_index: number | null
    dropped_bans: number
    skipped_bans: PickBanSkippedBanRef[]
    pool: PickBanPoolCard[]
    teams: { team_a: PickBanTeam | null; team_b: PickBanTeam | null }
    a_side: PickBanSide | null
    side: PickBanSideBlock
    veto?: PickBanVeto | null
    ready: { team_a: PickBanReady | null; team_b: PickBanReady | null }
    selection_preview: PickBanSelectionPreview | null
    pacing: PickBanPacing
    paused: boolean
    paused_at: string | null
    paused_seconds: number
    opened_at: string | null
    started_at: string | null
    completed_at: string | null
    ended_at: string | null
    edited: boolean
    final_maps: PickBanFinalMap[] | null
    end_reason: string | null
    warnings: PickBanWarning[]
    results_present: boolean
    blocking_reasons: PickBanBlockingReason[]
    blocking_reason: PickBanBlockingReason | null
    viewer: PickBanViewer
    capabilities: PickBanCapabilities
}

export type PickBanStateRead =
    | { kind: 'unchanged'; serverNow: string | null }
    | { kind: 'fresh'; state: PickBanState; etag: string | null; serverNow: string | null }

function pickBanMatchPath(slug: string, matchId: string, suffix = ''): string {
    return eventPath(slug, `/matches/${encodeURIComponent(matchId)}/pick-ban${suffix}`)
}

function pickBanAdminMatchPath(slug: string, matchId: string, suffix: string): string {
    return eventPath(slug, `/admin/matches/${encodeURIComponent(matchId)}/pick-ban${suffix}`)
}

export async function fetchPickBanState(
    accessToken: string | undefined,
    slug: string,
    matchId: string,
    opts: { etag?: string | null; signal?: AbortSignal } = {},
): Promise<PickBanStateRead> {
    const res = await apiRequest(pickBanMatchPath(slug, matchId), {
        token: accessToken,
        signal: opts.signal,
        headers: opts.etag ? { 'If-None-Match': opts.etag } : {},
    })
    const headerServerNow = res.headers.get('X-Server-Now')
    if (res.status === 304) return { kind: 'unchanged', serverNow: headerServerNow }
    if (!res.ok) throw await apiErrorFor(res)
    const json = await res.json()
    if (!json?.success || !json.data) throw new Error('Invalid response format from server')
    const state = json.data as PickBanState
    return { kind: 'fresh', state, etag: res.headers.get('ETag'), serverNow: state.server_now || headerServerNow }
}

export interface PickBanParticipantCommandBodies {
    side: PickBanSideCommandBody
    veto: PickBanVetoCommandBody
    ready: { version: number }
    unready: { version: number }
    hover: { map: string | null; version: number }
    lock: { map: string; plan_index: number; version: number }
}

export type PickBanOverrideSequenceBody = ({ preset_id: PickBanPresetId } | { from_stage_key: string }) & { version: number }

export interface PickBanEditFinalEntry {
    map: string
    picked_by: PickBanSide | null
    decider: boolean
}

export interface PickBanManagerCommandBodies {
    open: undefined
    start: { version: number }
    pause: { version: number }
    resume: { version: number }
    undo: { version: number }
    restart: { version: number }
    cancel: { version: number }
    swap: { version: number }
    side: PickBanSideCommandBody
    veto: PickBanVetoForTeamBody
    'side-chooser': PickBanSideChooserBody
    sides: PickBanSetSidesBody
    'override-sequence': PickBanOverrideSequenceBody
    lock: { side: PickBanSide; map: string; plan_index: number; version: number }
    'hand-over': { side: PickBanSide; user_id: string | null; version: number }
    'edit-final': { maps: PickBanEditFinalEntry[]; version: number }
}

export type PickBanParticipantCommand = keyof PickBanParticipantCommandBodies

export type PickBanManagerCommand = keyof PickBanManagerCommandBodies

export type PickBanCommandScope = 'participant' | 'manager'

const PICK_BAN_MANAGER_PUT_COMMANDS: readonly PickBanManagerCommand[] = ['side-chooser', 'sides']

type PickBanCommandBodyArgs<B> = B extends undefined ? [] : [body: B]

export async function postPickBanCommand(
    accessToken: string,
    slug: string,
    matchId: string,
    scope: PickBanCommandScope,
    command: PickBanParticipantCommand | PickBanManagerCommand,
    body?: object,
): Promise<PickBanState> {
    const path = scope === 'manager'
        ? pickBanAdminMatchPath(slug, matchId, `/${command}`)
        : pickBanMatchPath(slug, matchId, `/${command}`)
    const method = scope === 'manager' && PICK_BAN_MANAGER_PUT_COMMANDS.includes(command as PickBanManagerCommand) ? 'PUT' : 'POST'
    return apiGet<PickBanState>(path, { token: accessToken, method, body })
}

export async function sendPickBanCommand<C extends PickBanParticipantCommand>(
    accessToken: string,
    slug: string,
    matchId: string,
    command: C,
    body: PickBanParticipantCommandBodies[C],
): Promise<PickBanState> {
    return postPickBanCommand(accessToken, slug, matchId, 'participant', command, body)
}

export async function sendPickBanManagerCommand<C extends PickBanManagerCommand>(
    accessToken: string,
    slug: string,
    matchId: string,
    command: C,
    ...body: PickBanCommandBodyArgs<PickBanManagerCommandBodies[C]>
): Promise<PickBanState> {
    return postPickBanCommand(accessToken, slug, matchId, 'manager', command, body[0])
}

export interface PickBanQueueTeam {
    id: string
    name: string
}

export interface PickBanQueueEntry {
    match_id: string
    stage_key: string
    stage_name: string
    round_no: number | null
    round_label: string | null
    scheduled_at: string | null
    teams: { team_a: PickBanQueueTeam | null; team_b: PickBanQueueTeam | null }
    session_status: PickBanSessionStatus
    ready_count: number
    online_count: number
    startable: boolean
    blocking_reason: PickBanErrorCode | null
    streamer?: EventStreamer | null
}

export async function fetchPickBanQueue(accessToken: string, slug: string, signal?: AbortSignal): Promise<PickBanQueueEntry[]> {
    const data = await apiGetOr<{ matches?: PickBanQueueEntry[] }>(eventPath(slug, '/admin/pick-ban/queue'), { matches: [] }, { token: accessToken, signal })
    return asArray<PickBanQueueEntry>(data.matches)
}

export async function fetchEventStreamers(accessToken: string, slug: string, signal?: AbortSignal): Promise<EventStreamer[]> {
    const data = await apiGetOr<{ items?: EventStreamer[] }>(eventPath(slug, '/admin/streamers'), { items: [] }, { token: accessToken, signal })
    return asArray<EventStreamer>(data.items)
}

export async function setMatchStreamer(accessToken: string, slug: string, matchId: string, userId: string | null): Promise<EventStreamer | null> {
    const data = await apiGet<{ streamer: EventStreamer | null }>(
        eventPath(slug, `/admin/matches/${encodeURIComponent(matchId)}/streamer`),
        { token: accessToken, method: 'PUT', body: { user_id: userId } },
    )
    return data.streamer ?? null
}

export async function fetchEventMatchAdmins(accessToken: string, slug: string, signal?: AbortSignal): Promise<EventMatchAdmin[]> {
    const data = await apiGetOr<{ items?: EventMatchAdmin[] }>(eventPath(slug, '/admin/match-admins'), { items: [] }, { token: accessToken, signal })
    return asArray<EventMatchAdmin>(data.items)
}

export async function setMatchAdmin(accessToken: string, slug: string, matchId: string, userId: string | null): Promise<EventMatchAdmin | null> {
    const data = await apiGet<{ match_admin: EventMatchAdmin | null }>(
        eventPath(slug, `/admin/matches/${encodeURIComponent(matchId)}/match-admin`),
        { token: accessToken, method: 'PUT', body: { user_id: userId } },
    )
    return data.match_admin ?? null
}

export type Person = { id: string; alias: string }

export type Standing = { rank: number; of: number } | { top_pct: number } | null

export type ArchetypeKey = 'grinder' | 'record_hunter' | 'explorer' | 'specialist' | 'night_owl'
    | 'social_butterfly' | 'team_player' | 'architect' | 'glow_up' | 'weekend_warrior'

export type ViewSource = 'popup' | 'sidebar' | 'banner' | 'profile' | 'switcher' | 'link' | 'self'

export type SlideKey = 'intro' | 'opening' | 'time' | 'clock' | 'maps' | 'runs' | 'records' | 'nemesis'
    | 'crew' | 'rival' | 'cup' | 'clan' | 'mapper' | 'archetype' | 'note' | 'summary'

export type WDL = { w: number; d: number; l: number }

export type RecapUnit = 'hours' | 'caps'

export type RecapCardFormat = 'story' | 'square' | 'wide'

export interface RecapStatus {
    live: boolean
    years: number[]
    featured: { year: number; until: string } | null
    owner: boolean
    me: { years: number[]; hidden: boolean; time_zone: string | null } | null
}

export interface PlayerRecapChapters {
    opening?: {
        first_cap: { map: string; at: string; time: number }
        calendar: { [date: string]: number }
        unit: RecapUnit
        days_played: number
        busiest_day?: { date: string; hours: number }
        typical_day_hours?: number
    }
    time?: {
        hours: number
        standing: Standing
        previous_year_hours?: number
        months: number[]
        longest: { hours: number; map: string; at: string }
        servers: { name: string; hours: number }[]
        spectating_hours: number
        grind_minutes_per_cap?: number
    }
    clock?: { hours: number[]; weekday: number[]; peak_hour: number; night_share: number; weekend_share: number }
    maps?: {
        top: { map: string; hours: number; caps: number; difficulty: number | null }[]
        played: number
        capped: number
        first_time: number
        hardest_new?: { map: string; difficulty: number; cappers_ever: number; at: string }
        hardest_earned?: { map: string; hours: number; caps: number }
        new_releases?: { capped: number; total: number }
        difficulty?: { average: number; most_played: number; most_played_hours: number }
    }
    runs?: {
        caps: number
        standing: Standing
        team: number
        months: number[]
        best_day: { date: string; caps: number; map: string }
        streak?: { days: number; from: string; to: string }
        run_hours: number
        pbs_set: number
        old_pbs_beaten: number
        glow_up?: { map: string; from: number; to: number }
        most_capped: { map: string; caps: number }
        dodges?: number
    }
    records?: {
        solo: number
        team: number
        solo_maps: number
        team_maps: number
        standing_held: number
        months: number[]
        longest_reign?: { map: string; days: number; ongoing: boolean }
        taken_from: (Person & { n: number })[]
        lost_to: (Person & { n: number })[]
        partner?: Person & { n: number }
        closest_miss?: { map: string; gap: number; holder: Person }
        medals: { champion: number; gold: number; silver: number; bronze: number }
    }
    nemesis?: {
        map: string
        deaths: number
        caps: number
        total_deaths: number
        worst: { map: string; at: string; deaths: number }
        runners_up: { map: string; deaths: number }[]
        hours_rank?: number
        cup_bans?: number
        unbeaten?: { map: string; hours: number }
    }
    crew?: {
        together: (Person & { hours: number })[]
        met: number
        together_beats_pct: number
        partners: (Person & { runs: number })[]
    }
    rival?: { person: Person; took: number; lost: number; maps: string[] }
    cup?: {
        event: { slug: string; name: string }
        role: 'player' | 'crew'
        team?: { id: string; name: string; members: Person[] }
        medal?: 'gold' | 'silver' | 'bronze'
        one_map_from_gold?: boolean
        path?: { label: string; opponent?: string; score?: [number, number]; finish?: string }[]
        record?: { matches: WDL; maps: WDL; caps: { for: number; against: number } }
        group_maps?: [number, number]
        signature?: { map: string; picked: number; won: number }
        most_banned?: { map: string; n: number }
        records_held?: number
        crew_roles?: { role: 'caster' | 'streamer' | 'referee'; matches: number }[]
        predictions?: { bets: number; best_call?: { label: string; payout: number }; standing: Standing }
    }
    clan?: {
        id: string
        name: string
        tag: string
        rank: number
        of: number
        caps: number
        hours: number
        wrs: number
        members: (Person & { caps: number; hours: number; wrs: number })[]
        founder: Person
        top: Person & { caps: number }
    }
    mapper?: {
        players: number
        others_hours: number
        released: number
        maps: {
            map: string
            released_at: string
            difficulty: number | null
            others_hours: number
            players: number
            caps: number
            wr_holder?: Person
        }[]
    }
    archetype?: { key: ArchetypeKey; traits: { key: ArchetypeKey; top_pct: number }[] }
    note?: { text: string; by: Person }
}

export interface PlayerRecap {
    schema: 1
    year: number
    window: { start: string; end: string }
    computed_at: string
    tier: 'full' | 'mapper' | 'short'
    unit: RecapUnit
    player: Person & { clan_tag?: string }
    years: number[]
    time_zone: { name: string; source: 'saved' | 'server' }
    viewer: { is_owner: boolean; views?: number; hidden?: boolean }
    chapters: PlayerRecapChapters
    summary: {
        hours?: number
        caps?: number
        world_records?: number
        maps_capped?: number
        top_maps: string[]
        crew: Person[]
        cup?: string
        nemesis?: string
        peak_hour?: number
        archetype?: ArchetypeKey
    }
    cards: { [format in RecapCardFormat]: string }
}

export type RankedPerson = Person & { value: number }

export interface CommunityRecap {
    schema: 1
    year: number
    window: { start: string; end: string }
    computed_at: string
    years: number[]
    unit: RecapUnit
    totals: {
        hours: number | null
        caps: number
        players: number
        world_records: number
        maps_added: number
        new_players: number
        dodges: number | null
        deaths: number
        spectating_hours: number | null
        maps_capped: number
    }
    months: { caps: number[]; hours: number[] | null }
    map_of_the_year?: { map: string; players: number; hours?: number; caps?: number }
    new_maps: { count: number; top: { map: string; players: number; author?: Person }[] }
    top_mapper?: Person & { others_hours: number; maps: number }
    busiest_day?: { date: string; players: number; hours?: number; caps?: number }
    most_beaten_wr?: { map: string; breaks: number }
    hardest_map?: { map: string; hours: number; caps: number; players: number }
    cup?: {
        event: { slug: string; name: string }
        podium: { place: 1 | 2 | 3; team: { id: string; name: string; members: Person[] } }[]
    }
    hall_of_fame: { hours: RankedPerson[]; caps: RankedPerson[]; world_records: RankedPerson[]; maps: RankedPerson[] }
}

export interface RecapViewItem {
    id: string
    viewer: Person | null
    recap: Person
    source: ViewSource
    furthest_slide: SlideKey | null
    finished: boolean
    card_downloads: number
    link_copies: number
    started_at: string
    last_seen_at: string
}

export interface RecapAnalytics {
    year: number
    totals: { views: number; unique_viewers: number; completion_rate: number; card_downloads: number; link_copies: number }
    players: { with_recap: number; opened_own: number }
    drop_off: { slide: SlideKey; share: number }[]
    sources: { source: ViewSource; views: number }[]
    most_viewed: (Person & { views: number })[]
    recent: { items: RecapViewItem[]; next: string | null }
}

export interface RecapPreferences {
    hidden: boolean
    time_zone: string | null
}

export interface RecapViewStart {
    source: ViewSource
    slide_count: number
    session?: string
}

export interface RecapViewPatch {
    furthest_slide?: SlideKey
    finished?: true
    card_download?: true
    link_copy?: true
}

export interface RecapViewProgress {
    id: string
    furthest_slide: SlideKey | null
    finished: boolean
    card_downloads: number
    link_copies: number
}

export interface RecapRecompute {
    year: number
    user_id: string
    tier: string | null
    computed_at: string | null
    community: boolean
}

function recapPath(year: number, userId?: string): string {
    const base = `/recap/${encodeURIComponent(String(year))}`
    return userId === undefined ? base : `${base}/${encodeURIComponent(userId)}`
}

async function nullOnNotFound<T>(read: Promise<T>): Promise<T | null> {
    try {
        return await read
    } catch (e) {
        if (e instanceof ApiError && e.status === 404) return null
        throw e
    }
}

export async function fetchRecapStatus(accessToken: string, signal?: AbortSignal): Promise<RecapStatus | null> {
    const data = await nullOnNotFound(apiGet<{ status: RecapStatus }>('/recap/status', { token: accessToken, signal }))
    return data?.status ?? null
}

export async function fetchCommunityRecap(accessToken: string, year: number, signal?: AbortSignal): Promise<CommunityRecap> {
    const data = await apiGet<{ recap: CommunityRecap }>(recapPath(year), { token: accessToken, signal })
    return data.recap
}

export async function fetchPlayerRecap(accessToken: string, year: number, userId: string, signal?: AbortSignal): Promise<PlayerRecap | null> {
    const data = await nullOnNotFound(apiGet<{ recap: PlayerRecap }>(recapPath(year, userId), { token: accessToken, signal }))
    return data?.recap ?? null
}

export async function fetchRecapYears(accessToken: string, userId: string, signal?: AbortSignal): Promise<number[]> {
    const data = await apiGet<{ years: number[] }>(`/recap/users/${encodeURIComponent(userId)}`, { token: accessToken, signal })
    return asArray<number>(data.years)
}

export async function saveRecapPreferences(accessToken: string, preferences: Partial<RecapPreferences>): Promise<RecapPreferences> {
    const data = await apiGet<{ preferences: RecapPreferences }>('/recap/me/preferences', { token: accessToken, method: 'PUT', body: preferences })
    return data.preferences
}

export async function startRecapView(accessToken: string, year: number, userId: string, start: RecapViewStart): Promise<{ id: string } | null> {
    const data = await apiGet<{ view: { id: string } | null }>(`${recapPath(year, userId)}/views`, { token: accessToken, method: 'POST', body: start })
    return data.view ?? null
}

export async function updateRecapView(accessToken: string, viewId: string, patch: RecapViewPatch, keepalive = false): Promise<RecapViewProgress> {
    const data = await apiGet<{ view: RecapViewProgress }>(`/recap/views/${encodeURIComponent(viewId)}`, { token: accessToken, method: 'PATCH', body: patch, keepalive })
    return data.view
}

export async function fetchRecapAnalytics(accessToken: string, year: number, before?: string, signal?: AbortSignal): Promise<RecapAnalytics> {
    const query = new URLSearchParams({ year: String(year) })
    if (before) query.set('before', before)
    const data = await apiGet<{ analytics: RecapAnalytics }>(`/recap/admin/views?${query}`, { token: accessToken, signal })
    return data.analytics
}

export async function recomputeRecap(accessToken: string, request: { year: number; user_id: string; community?: boolean }): Promise<RecapRecompute> {
    const data = await apiGet<{ recompute: RecapRecompute }>('/recap/admin/recompute', { token: accessToken, method: 'POST', body: request })
    return data.recompute
}

export function recapCardUrl(year: number, userId: string, format: RecapCardFormat): string {
    return `${API_BASE_URL}${recapPath(year, userId)}/card.png?format=${format}`
}
