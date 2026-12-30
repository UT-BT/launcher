import {
    apiGet,
    asArray,
    asNonEmptyObj,
    asNum,
    asNumOrNull,
    asStr,
    normaliseActiveTitle,
    type ActiveTitle,
    type ApiRequestOptions,
} from './api'

export const DAILY_MAP_BOARDS = ['streak', 'month', 'total'] as const

export type DailyMapBoard = (typeof DAILY_MAP_BOARDS)[number]

export type DailyMapDayState = 'live' | 'finished' | 'cancelled'

export type DailyMapTodayState = 'live' | 'cancelled' | 'none'

export type DailyMapSource = 'auto' | 'new' | 'forced'

export const DAILY_MAP_ERROR_CODES = [
    'daily_map_day_not_found',
    'daily_map_board_not_found',
    'daily_map_month_invalid',
    'daily_map_day_not_plannable',
    'daily_map_not_eligible',
    'daily_map_day_changed',
    'daily_map_bonus_month_started',
] as const

export type DailyMapErrorCode = (typeof DAILY_MAP_ERROR_CODES)[number]

export interface DailyMapInfo {
    name: string
    difficulty: number
    author: string
    author_id: string | null
    author_title: ActiveTitle | null
    has_screenshot: boolean
    world_record: number | null
    rating: number | null
    reviews: number
}

export interface DailyMapPlayer {
    place: number
    user_id: string
    alias: string | null
    active_title: ActiveTitle | null
}

export interface DailyMapRow extends DailyMapPlayer {
    cap_id: string
    cap_time_seconds: number
    set_at: string
    verified: boolean
}

export interface DailyMapGoal {
    target: number
    players: number
    reached: boolean
}

export interface DailyMapPoints {
    now: number
    with_goal: number
}

export interface DailyMapDay {
    day: string
    state: DailyMapDayState
    starts_at: string
    ends_at: string
    map: DailyMapInfo
    is_new: boolean
    hard: boolean
    goal: DailyMapGoal
    points: DailyMapPoints | null
}

export interface DailyMapStreak {
    current: number
    longest: number
    freezes: number
}

export interface DailyMapMonth {
    key: string
    done: number
    bonus: number | null
}

export interface DailyMapViewer {
    done: boolean
    row: DailyMapRow | null
    reviewed: boolean
    streak: DailyMapStreak
    month: DailyMapMonth
}

export interface DailyMapPrevious {
    day: DailyMapDay
    top: DailyMapRow[]
}

export interface DailyMapToday {
    state: DailyMapTodayState
    server_now: string
    next_starts_at: string
    day: DailyMapDay | null
    top: DailyMapRow[]
    me: DailyMapViewer | null
    previous: DailyMapPrevious | null
}

export interface DailyMapPastDay {
    day: DailyMapDay
    winner: DailyMapRow | null
    me: { done: boolean; place: number | null } | null
}

export interface DailyMapPastDays {
    total: number
    rows: DailyMapPastDay[]
}

export interface DailyMapDayPage {
    day: DailyMapDay
    total: number
    rows: DailyMapRow[]
    me: DailyMapRow | null
}

export interface DailyMapBoardRow extends DailyMapPlayer {
    value: number
    longest: number | null
    wins: number
}

export interface DailyMapLeaderboard {
    board: DailyMapBoard
    month: string | null
    total: number
    rows: DailyMapBoardRow[]
    me: DailyMapBoardRow | null
}

export interface DailyMapUser {
    user_id: string
    streak: DailyMapStreak
    done_total: number
    month: DailyMapMonth
    wins: number
    authored_days: number
}

export interface DailyMapMapDay {
    day: string
    players: number
    goal_reached: boolean
    winner: DailyMapRow | null
}

export interface DailyMapMapDays {
    map: string
    days: DailyMapMapDay[]
}

export interface DailyMapStaffToday {
    day: DailyMapDay
    source: DailyMapSource
    cancel_reason: string | null
}

export interface DailyMapNextDay {
    day: string
    starts_at: string
    source: DailyMapSource
    map: DailyMapInfo
}

export interface DailyMapPlannedDay extends DailyMapNextDay {
    planned_by: string | null
}

export interface DailyMapExclusion {
    map: string
    reason: string
    excluded_by: string | null
    excluded_at: string
}

export interface DailyMapSettings {
    goal_players: number
    goal_players_hard: number
    bonus_from: string | null
}

export interface DailyMapStaffOverview {
    today: DailyMapStaffToday | null
    next: DailyMapNextDay | null
    planned: DailyMapPlannedDay[]
    plannable: { from: string; to: string }
    exclusions: DailyMapExclusion[]
    settings: DailyMapSettings
}

export interface DailyMapPageParams {
    limit?: number
    offset?: number
}

export interface DailyMapListParams extends DailyMapPageParams {
    search?: string
}

export interface DailyMapLeaderboardParams extends DailyMapListParams {
    month?: string
}

function dailyMapPath(path: string, { month, limit, offset, search }: DailyMapLeaderboardParams = {}): string {
    const usp = new URLSearchParams()
    if (month) usp.set('month', month)
    if (limit !== undefined) usp.set('limit', String(limit))
    if (offset !== undefined) usp.set('offset', String(offset))
    if (search) usp.set('search', search)
    const query = usp.toString()
    return `/v2/daily-map/${path}${query ? `?${query}` : ''}`
}

function normaliseInfo(raw: any): DailyMapInfo {
    return {
        name: asStr(raw?.name),
        difficulty: asNum(raw?.difficulty),
        author: asStr(raw?.author),
        author_id: raw?.author_id == null ? null : String(raw.author_id),
        author_title: normaliseActiveTitle(raw?.author_title),
        has_screenshot: Boolean(raw?.has_screenshot),
        world_record: asNumOrNull(raw?.world_record),
        rating: asNumOrNull(raw?.rating),
        reviews: asNum(raw?.reviews),
    }
}

function normalisePlayer(raw: any): DailyMapPlayer {
    return {
        place: asNum(raw.place),
        user_id: String(raw.user_id),
        alias: raw.alias ?? null,
        active_title: normaliseActiveTitle(raw.active_title),
    }
}

function normaliseRow(raw: any): DailyMapRow {
    return {
        ...normalisePlayer(raw),
        cap_id: String(raw.cap_id),
        cap_time_seconds: asNum(raw.cap_time_seconds),
        set_at: asStr(raw.set_at),
        verified: Boolean(raw.verified),
    }
}

function rowOrNull(raw: unknown): DailyMapRow | null {
    const row = asNonEmptyObj(raw)
    return row && normaliseRow(row)
}

function normalisePoints(raw: unknown): DailyMapPoints | null {
    const points = asNonEmptyObj<DailyMapPoints>(raw)
    return points && { now: asNum(points.now), with_goal: asNum(points.with_goal) }
}

function normaliseDay(raw: any): DailyMapDay {
    return {
        day: asStr(raw.day),
        state: raw.state,
        starts_at: asStr(raw.starts_at),
        ends_at: asStr(raw.ends_at),
        map: normaliseInfo(raw.map),
        is_new: Boolean(raw.is_new),
        hard: Boolean(raw.hard),
        goal: { target: asNum(raw.goal?.target), players: asNum(raw.goal?.players), reached: Boolean(raw.goal?.reached) },
        points: normalisePoints(raw.points),
    }
}

function normaliseStreak(raw: any): DailyMapStreak {
    return { current: asNum(raw?.current), longest: asNum(raw?.longest), freezes: asNum(raw?.freezes) }
}

function normaliseMonth(raw: any): DailyMapMonth {
    return { key: asStr(raw?.key), done: asNum(raw?.done), bonus: asNumOrNull(raw?.bonus) }
}

function normaliseViewer(raw: any): DailyMapViewer {
    return {
        done: Boolean(raw.done),
        row: rowOrNull(raw.row),
        reviewed: Boolean(raw.reviewed),
        streak: normaliseStreak(raw.streak),
        month: normaliseMonth(raw.month),
    }
}

function normaliseToday(raw: any): DailyMapToday {
    const day = asNonEmptyObj(raw.day)
    const me = asNonEmptyObj(raw.me)
    const previous = asNonEmptyObj<DailyMapPrevious>(raw.previous)
    return {
        state: raw.state,
        server_now: asStr(raw.server_now),
        next_starts_at: asStr(raw.next_starts_at),
        day: day && normaliseDay(day),
        top: asArray(raw.top).map(normaliseRow),
        me: me && normaliseViewer(me),
        previous: previous && { day: normaliseDay(previous.day), top: asArray(previous.top).map(normaliseRow) },
    }
}

function normalisePastDay(raw: any): DailyMapPastDay {
    const me = asNonEmptyObj<{ done: unknown; place: unknown }>(raw.me)
    return {
        day: normaliseDay(raw.day),
        winner: rowOrNull(raw.winner),
        me: me && { done: Boolean(me.done), place: asNumOrNull(me.place) },
    }
}

function normaliseBoardRow(raw: any): DailyMapBoardRow {
    return { ...normalisePlayer(raw), value: asNum(raw.value), longest: asNumOrNull(raw.longest), wins: asNum(raw.wins) }
}

function normaliseMapDay(raw: any): DailyMapMapDay {
    return {
        day: asStr(raw.day),
        players: asNum(raw.players),
        goal_reached: Boolean(raw.goal_reached),
        winner: rowOrNull(raw.winner),
    }
}

function normaliseNextDay(raw: any): DailyMapNextDay {
    return { day: asStr(raw.day), starts_at: asStr(raw.starts_at), source: raw.source, map: normaliseInfo(raw.map) }
}

function normaliseExclusion(raw: any): DailyMapExclusion {
    return {
        map: asStr(raw.map),
        reason: asStr(raw.reason),
        excluded_by: raw.excluded_by ?? null,
        excluded_at: asStr(raw.excluded_at),
    }
}

function normaliseStaffOverview(raw: any): DailyMapStaffOverview {
    const today = asNonEmptyObj<DailyMapStaffToday>(raw.today)
    const next = asNonEmptyObj(raw.next)
    return {
        today: today && { day: normaliseDay(today.day), source: today.source, cancel_reason: today.cancel_reason ?? null },
        next: next && normaliseNextDay(next),
        planned: asArray<any>(raw.planned).map(day => ({ ...normaliseNextDay(day), planned_by: day.planned_by ?? null })),
        plannable: { from: asStr(raw.plannable?.from), to: asStr(raw.plannable?.to) },
        exclusions: asArray(raw.exclusions).map(normaliseExclusion),
        settings: {
            goal_players: asNum(raw.settings?.goal_players),
            goal_players_hard: asNum(raw.settings?.goal_players_hard),
            bonus_from: asStr(raw.settings?.bonus_from) || null,
        },
    }
}

export async function fetchDailyMapToday(accessToken: string, signal?: AbortSignal): Promise<DailyMapToday> {
    return normaliseToday(await apiGet<any>(dailyMapPath('today'), { token: accessToken, signal }))
}

export async function fetchDailyMapDays(accessToken: string, params: DailyMapPageParams = {}, signal?: AbortSignal): Promise<DailyMapPastDays> {
    const raw = await apiGet<any>(dailyMapPath('days', params), { token: accessToken, signal })
    return { total: asNum(raw.total), rows: asArray(raw.rows).map(normalisePastDay) }
}

export async function fetchDailyMapDay(
    accessToken: string,
    day: string,
    params: DailyMapListParams = {},
    signal?: AbortSignal,
): Promise<DailyMapDayPage> {
    const raw = await apiGet<any>(dailyMapPath(`days/${encodeURIComponent(day)}`, params), { token: accessToken, signal })
    return { day: normaliseDay(raw.day), total: asNum(raw.total), rows: asArray(raw.rows).map(normaliseRow), me: rowOrNull(raw.me) }
}

export async function fetchDailyMapLeaderboard(
    accessToken: string,
    board: DailyMapBoard,
    params: DailyMapLeaderboardParams = {},
    signal?: AbortSignal,
): Promise<DailyMapLeaderboard> {
    const raw = await apiGet<any>(dailyMapPath(`leaderboards/${encodeURIComponent(board)}`, params), { token: accessToken, signal })
    const me = asNonEmptyObj(raw.me)
    return {
        board: raw.board,
        month: asStr(raw.month) || null,
        total: asNum(raw.total),
        rows: asArray(raw.rows).map(normaliseBoardRow),
        me: me && normaliseBoardRow(me),
    }
}

export async function fetchDailyMapUser(accessToken: string, userId: string | number, signal?: AbortSignal): Promise<DailyMapUser> {
    const raw = await apiGet<any>(dailyMapPath(`users/${encodeURIComponent(String(userId))}`), { token: accessToken, signal })
    return {
        user_id: String(raw.user_id),
        streak: normaliseStreak(raw.streak),
        done_total: asNum(raw.done_total),
        month: normaliseMonth(raw.month),
        wins: asNum(raw.wins),
        authored_days: asNum(raw.authored_days),
    }
}

export async function fetchDailyMapMapDays(accessToken: string, mapName: string, signal?: AbortSignal): Promise<DailyMapMapDays> {
    const raw = await apiGet<any>(dailyMapPath(`maps/${encodeURIComponent(mapName)}`), { token: accessToken, signal })
    return { map: asStr(raw.map), days: asArray(raw.days).map(normaliseMapDay) }
}

async function staffRequest(accessToken: string, path = '', opts: ApiRequestOptions = {}): Promise<DailyMapStaffOverview> {
    return normaliseStaffOverview(await apiGet<any>(`/admin/daily-map${path}`, { ...opts, token: accessToken }))
}

export function fetchDailyMapStaffOverview(accessToken: string, signal?: AbortSignal): Promise<DailyMapStaffOverview> {
    return staffRequest(accessToken, '', { signal })
}

export function planDailyMap(accessToken: string, day: string, map: string): Promise<DailyMapStaffOverview> {
    return staffRequest(accessToken, '/plan', { method: 'PUT', body: { day, map } })
}

export function unplanDailyMap(accessToken: string, day: string): Promise<DailyMapStaffOverview> {
    return staffRequest(accessToken, '/plan', { method: 'DELETE', body: { day } })
}

export function skipDailyMap(accessToken: string, day: string): Promise<DailyMapStaffOverview> {
    return staffRequest(accessToken, '/skip', { method: 'POST', body: { day } })
}

export function cancelDailyMap(accessToken: string, day: string, reason: string): Promise<DailyMapStaffOverview> {
    return staffRequest(accessToken, '/cancel', { method: 'POST', body: { day, reason } })
}

export function excludeFromDailyMap(accessToken: string, map: string, reason: string): Promise<DailyMapStaffOverview> {
    return staffRequest(accessToken, '/exclusions', { method: 'POST', body: { map, reason } })
}

export function liftDailyMapExclusion(accessToken: string, map: string): Promise<DailyMapStaffOverview> {
    return staffRequest(accessToken, '/exclusions', { method: 'DELETE', body: { map } })
}

export function updateDailyMapSettings(accessToken: string, settings: Partial<DailyMapSettings>): Promise<DailyMapStaffOverview> {
    return staffRequest(accessToken, '/settings', { method: 'PATCH', body: settings })
}
