import {
    apiGet,
    asArray,
    asNonEmptyObj,
    asNum,
    asNumOrNull,
    asStr,
    normaliseActiveTitle,
    toActiveTitle,
    type RushAwardedPeriod,
    type RushHeldTitle,
    type RushHistoryDay,
    type RushHolder,
    type RushListParams,
    type RushMapPoints,
    type RushMapPointsRow,
    type RushPageParams,
    type RushPeriodByRace,
    type RushPeriodParams,
    type RushPeriodWinner,
    type RushPlaces,
    type RushPlayer,
    type RushProvisionalWinner,
    type RushRace,
    type RushRatingRow,
    type RushRatings,
    type RushRisingPeriod,
    type RushRisingRow,
    type RushScorePeriod,
    type RushScoreRow,
    type RushTitle,
    type RushTrophy,
    type RushUser,
    type RushUserHistory,
    type RushUserMap,
    type RushUserMaps,
    type RushUserMonth,
    type RushUserYear,
    type RushWinners,
} from './api'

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

function normaliseRushPlaces(raw: any): RushPlaces {
    return { rank_change: asNumOrNull(raw.rank_change), firsts: asNumOrNull(raw.firsts), podiums: asNumOrNull(raw.podiums) }
}

function normaliseRushRatingRow(raw: any): RushRatingRow {
    return {
        ...normaliseRushPlayer(raw),
        ...normaliseRushPlaces(raw),
        rank: asNum(raw.rank),
        rating: asNum(raw.rating),
        maps_counted: asNum(raw.maps_counted),
        to_next: asNumOrNull(raw.to_next),
    }
}

function normaliseRushBonus(raw: any): { bonus?: number } {
    const bonus = asNumOrNull(raw?.bonus)
    return bonus === null ? {} : { bonus }
}

function normaliseRushScoreRow(raw: any): RushScoreRow {
    return {
        ...normaliseRushPlayer(raw),
        rank: asNum(raw.rank),
        score: asNum(raw.score),
        maps_counted: asNum(raw.maps_counted),
        ...normaliseRushBonus(raw),
    }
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
    return {
        ...normaliseRushUserYear(raw),
        gained: asNum(raw?.gained),
        rising_rank: asNumOrNull(raw?.rising_rank),
        ...normaliseRushBonus(raw),
    }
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
