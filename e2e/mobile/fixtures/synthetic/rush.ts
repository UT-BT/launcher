import type { CapDetailRush, LeaderboardEntry, Map as MapEntry, PlayerListRow, RushMapPoints, RushPeriodState, RushRatingRow, UserSummaryRush } from '../../../../app/utils/api'
import { CAP_TYPE_UTBT_CERTIFIED } from '../../../../app/utils/capTypes'
import { rushPeriodError, rushRatingFixture } from '../../../../app/utils/fixtures/rushRatingFixtures'
import { dataFrom, requestPath } from '../data'
import { ok, type FixtureReply, type FixtureRoute, type FixtureSet } from '../types'
import { daysAgo, hoursAgo, person, syntheticId } from './people'

const EXTENDED_SETS = ['home', 'home-signed-in', 'players', 'player-detail', 'maps-detail', 'cap-detail']

const CALCULATED_AT = hoursAgo(1)

const FIRST_MONTH = '2027-01'
const PERIODS_NOW = Math.max(Date.now(), Date.parse(`${FIRST_MONTH}-15T12:00:00Z`))
const CURRENT_MONTH = new Date(PERIODS_NOW).toISOString().slice(0, 7)
const CURRENT_YEAR = CURRENT_MONTH.slice(0, 4)
const PERIOD_KEY = /^\d{4}(-(0[1-9]|1[0-2]))?$/

const RATINGS = rushRatingFixture('ratings')
const USER = rushRatingFixture('user')
const EXAMPLE_POINTS = rushRatingFixture('mapPoints').rows.map(row => row.place_points)

const EXAMPLE_BONUSES = [100, 0, 45]

const oneDecimal = (value: number) => Math.round(value * 10) / 10

function ratingRow(index: number): RushRatingRow {
    if (index < RATINGS.rows.length) return RATINGS.rows[index]
    const last = RATINGS.rows[RATINGS.rows.length - 1]
    const share = (position: number) => (RATINGS.total - position) / (RATINGS.total - RATINGS.rows.length + 1)
    const left = share(index)
    const rating = oneDecimal(last.rating * left)
    return {
        rank: index + 1,
        user_id: syntheticId(index + 1),
        alias: person(index).alias,
        active_title: null,
        rating,
        maps_counted: Math.max(1, Math.round(last.maps_counted * left)),
        to_next: oneDecimal(oneDecimal(last.rating * share(index - 1)) - rating),
        rank_change: null,
        firsts: 0,
        podiums: 0,
    }
}

const RATING_ROWS = Array.from({ length: RATINGS.total }, (_, index) => ratingRow(index))

function pageOf<Row>(rows: readonly Row[], url: URL): Row[] {
    const limit = Number(url.searchParams.get('limit') ?? 50)
    const offset = Number(url.searchParams.get('offset') ?? 0)
    return rows.slice(offset, offset + limit)
}

function ranking<Row extends { alias: string | null }>(rows: readonly Row[], url: URL): { total: number; rows: Row[] } {
    const search = url.searchParams.get('search')?.toLowerCase() ?? ''
    const found = rows.filter(row => (row.alias ?? '').toLowerCase().includes(search))
    return { total: found.length, rows: pageOf(found, url) }
}

function lastSegment(url: URL): string {
    return requestPath(url).split('/').at(-1)!
}

function refused(code: Parameters<typeof rushPeriodError>[0]): FixtureReply {
    const { status, body } = rushPeriodError(code)
    return { status, json: body }
}

function periodKey(segment: string): string | null {
    if (segment === 'current-month') return CURRENT_MONTH
    if (segment === 'current-year') return CURRENT_YEAR
    const current = segment.includes('-') ? CURRENT_MONTH : CURRENT_YEAR
    const first = segment.includes('-') ? FIRST_MONTH : FIRST_MONTH.slice(0, 4)
    return PERIOD_KEY.test(segment) && segment >= first && segment <= current ? segment : null
}

function periodTimes(key: string) {
    const [year, month] = key.split('-').map(Number)
    const starts = month ? Date.UTC(year, month - 1) : Date.UTC(year, 0)
    const ends = month ? Date.UTC(year, month) : Date.UTC(year + 1, 0)
    const awards = ends + 86_400_000
    const state: RushPeriodState = PERIODS_NOW < ends ? 'open' : PERIODS_NOW < awards ? 'provisional' : 'final'
    return {
        key,
        state,
        starts_at: new Date(starts).toISOString(),
        ends_at: new Date(ends).toISOString(),
        awards_at: new Date(awards).toISOString(),
        calculated_at: state === 'final' ? new Date(awards).toISOString() : CALCULATED_AT,
    }
}

function periodReply(url: URL): FixtureReply {
    const key = periodKey(lastSegment(url))
    if (!key) return refused('rush_period_not_found')
    const times = periodTimes(key)
    if (url.searchParams.get('race') === 'rising') {
        if (!key.includes('-')) return refused('rush_race_not_available')
        const rising = rushRatingFixture('periodMonthRising')
        return ok({ ...rising, ...times, ...ranking(rising.rows, url) })
    }
    const month = times.state === 'open' ? 'periodMonthOpen' : 'periodMonthFinal'
    const score = rushRatingFixture(key.includes('-') ? month : 'periodYearOpen')
    const rows = key.includes('-')
        ? score.rows.map((row, index) => ({ ...row, bonus: Math.min(row.score, EXAMPLE_BONUSES[index % EXAMPLE_BONUSES.length]) }))
        : score.rows
    return ok({ ...score, ...times, ...ranking(rows, url) })
}

function winnersReply(url: URL): FixtureReply {
    const winners = rushRatingFixture('winners')
    return ok({ ...winners, periods: pageOf(winners.periods, url) })
}

function userReply(url: URL): FixtureReply {
    return ok({
        ...USER,
        user_id: lastSegment(url),
        calculated_at: CALCULATED_AT,
        month: { ...USER.month, key: CURRENT_MONTH, bonus: EXAMPLE_BONUSES[0] },
        year: { ...USER.year, key: CURRENT_YEAR },
        held_titles: [],
    })
}

function userMapsReply(): FixtureReply {
    const maps = rushRatingFixture('userMaps')
    return ok({ ...maps, rows: maps.rows.map(row => ({ ...row, set_at: daysAgo(row.age_days + 0.1) })) })
}

function userHistoryReply(): FixtureReply {
    const { days } = rushRatingFixture('userHistory')
    const newest = Date.parse(days[days.length - 1].day)
    return ok({ days: days.map(entry => ({ ...entry, day: daysAgo((newest - Date.parse(entry.day)) / 86_400_000).slice(0, 10) })) })
}

function placePoints(place: number): number {
    return EXAMPLE_POINTS[Math.min(place, EXAMPLE_POINTS.length) - 1]
}

function servedMapPoints(set: FixtureSet, segment: string): RushMapPoints {
    const data = dataFrom(set)
    const map = decodeURIComponent(segment)
    const details = data.api(`/maps/${segment}`) as Partial<MapEntry> | undefined
    const entries = (data.api(`/caps/leaderboard/map/${segment}`) as LeaderboardEntry[] | undefined) ?? []
    if ((details?.required_players ?? 1) > 1 || details?.active === false) return { map, players: 0, rows: [] }
    const best = new Map<string, LeaderboardEntry>()
    for (const entry of entries.toSorted((a, b) => a.cap_time_seconds - b.cap_time_seconds)) {
        if (entry.cap_type === CAP_TYPE_UTBT_CERTIFIED && !best.has(String(entry.user))) best.set(String(entry.user), entry)
    }
    const rows = [...best].map(([user, entry], index) => ({
        user_id: user,
        place: index + 1,
        place_points: placePoints(index + 1),
        cap_id: String(entry.id),
    }))
    return { map, players: rows.length, rows }
}

function rushRoutes(mapPoints: (segment: string) => RushMapPoints): FixtureRoute[] {
    return [
        { host: 'api', path: '/v2/rush/ratings', reply: url => ok({ calculated_at: CALCULATED_AT, ...ranking(RATING_ROWS, url), me: null }) },
        { host: 'api', path: /^\/v2\/rush\/periods\/[^/]+$/, reply: periodReply },
        { host: 'api', path: '/v2/rush/winners', reply: winnersReply },
        { host: 'api', path: /^\/v2\/rush\/users\/[^/]+$/, reply: userReply },
        { host: 'api', path: /^\/v2\/rush\/users\/[^/]+\/maps$/, reply: userMapsReply },
        { host: 'api', path: /^\/v2\/rush\/users\/[^/]+\/history$/, reply: userHistoryReply },
        { host: 'api', path: /^\/v2\/rush\/maps\/[^/]+$/, reply: url => ok(mapPoints(lastSegment(url))) },
    ]
}

function ranked(row: PlayerListRow): PlayerListRow {
    const { rating } = ratingRow(row.rank - 1)
    return { rush_rank: row.rank, rush_rating: rating, ...row }
}

function capRush(set: FixtureSet, cap: { id: string; map: string }): CapDetailRush | null {
    const { players, rows } = servedMapPoints(set, encodeURIComponent(cap.map))
    const row = rows.find(candidate => candidate.cap_id === cap.id)
    return row ? { place: row.place, players, place_points: row.place_points } : null
}

const SUMMARY_RUSH: UserSummaryRush = {
    rating: USER.rating,
    rank: USER.rank,
    maps_counted: USER.maps_counted,
    rank_change: 1,
    firsts: 214,
    podiums: 410,
}

function fieldsFor(set: FixtureSet, path: string): ((data: unknown) => unknown) | null {
    if (path === '/v2/players') return data => (data as PlayerListRow[]).map(ranked)
    if (/^\/v2\/summary\/user\/\d+$/.test(path)) return data => ({ rush: SUMMARY_RUSH, ...(data as object) })
    if (/^\/caps\/[^/]+\/detail$/.test(path)) {
        return data => ({ rush: capRush(set, (data as { cap: { id: string; map: string } }).cap), ...(data as object) })
    }
    return null
}

function withRushFields(set: FixtureSet, route: FixtureRoute): FixtureRoute {
    const add = typeof route.path === 'string' && route.host === 'api' ? fieldsFor(set, route.path) : null
    if (!add) return route
    return {
        ...route,
        reply: url => {
            const reply = typeof route.reply === 'function' ? route.reply(url) : route.reply
            const body = reply.json as { data?: unknown } | undefined
            return body?.data ? { ...reply, json: { ...body, data: add(body.data) } } : reply
        },
    }
}

export function withRush(set: FixtureSet): FixtureSet {
    if (!EXTENDED_SETS.includes(set.name)) return set
    return {
        ...set,
        routes: [...set.routes.map(route => withRushFields(set, route)), ...rushRoutes(segment => servedMapPoints(set, segment))],
    }
}

export const RUSH_RATING_SET: FixtureSet = {
    name: 'rush-rating',
    routes: rushRoutes(segment => ({ ...rushRatingFixture('mapPoints'), map: decodeURIComponent(segment) })),
}
