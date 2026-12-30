import type { Map as MapEntry } from '../../../../app/utils/api'
import type {
    DailyMapBoard,
    DailyMapBoardRow,
    DailyMapDay,
    DailyMapErrorCode,
    DailyMapPastDay,
    DailyMapRow,
    DailyMapStaffOverview,
    DailyMapToday,
} from '../../../../app/utils/dailyMapApi'
import { dailyMapError, dailyMapFixture } from '../../../../app/utils/fixtures/dailyMapFixtures'
import { dataFrom, requestPath } from '../data'
import { ok, type FixtureReply, type FixtureRoute, type FixtureSet } from '../types'
import { person, syntheticId, VIEWER } from './people'

const SIGNED_IN_SETS = ['home-signed-in', 'admin']
const EXTENDED_SETS = ['home', 'player-detail', 'maps-detail', ...SIGNED_IN_SETS]
const STAFF_WRITES = ['plan', 'skip', 'cancel', 'exclusions', 'settings']

const START_HOUR = '19'
const BERLIN_HOUR = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', hour: '2-digit', hourCycle: 'h23' })
const MS_PER_HOUR = 3_600_000
const MS_PER_DAY = 86_400_000
const NOW = Date.now()

const LIVE = dailyMapFixture('todayLive')
const PAST = dailyMapFixture('days')
const PAGE = dailyMapFixture('day')
const VIEWER_FIXTURE_ID = LIVE.me!.row!.user_id
const BOARD_FIXTURES = { streak: 'leaderboardStreak', month: 'leaderboardMonth', total: 'leaderboardTotal' } as const

function shiftDay(day: string, days: number): string {
    return new Date(Date.parse(day) + days * MS_PER_DAY).toISOString().slice(0, 10)
}

function daysBetween(from: string, to: string): number {
    return Math.round((Date.parse(to) - Date.parse(from)) / MS_PER_DAY)
}

function startOf(day: string): number {
    const winterStart = Date.parse(`${day}T18:00:00Z`)
    return BERLIN_HOUR.format(winterStart) === START_HOUR ? winterStart : winterStart - MS_PER_HOUR
}

function isoUtc(instant: number): string {
    return `${new Date(instant).toISOString().slice(0, 19)}+00:00`
}

const TODAY = isoUtc(NOW).slice(0, 10)
const RUNNING_DAY = startOf(TODAY) <= NOW ? TODAY : shiftDay(TODAY, -1)
const FIRST_DAY = shiftDay(RUNNING_DAY, -PAST.total)
const RUNNING_MONTH = RUNNING_DAY.slice(0, 7)

function onDay(day: DailyMapDay, key: string): DailyMapDay {
    return { ...day, day: key, starts_at: isoUtc(startOf(key)), ends_at: isoUtc(startOf(shiftDay(key, 1))) }
}

function rowOn(row: DailyMapRow, recorded: string, key: string): DailyMapRow {
    const share = (Date.parse(row.set_at) - startOf(recorded)) / MS_PER_DAY
    const starts = startOf(key)
    return { ...row, set_at: isoUtc(starts + (Math.min(NOW, startOf(shiftDay(key, 1))) - starts) * share) }
}

function asViewer<Row extends { user_id: string; alias: string | null }>(row: Row, signedIn: boolean): Row {
    return signedIn && row.user_id === VIEWER_FIXTURE_ID ? { ...row, user_id: VIEWER.id, alias: VIEWER.alias } : row
}

function isViewer(row: { user_id: string }): boolean {
    return row.user_id === VIEWER.id
}

const RUNNING = onDay(LIVE.day!, RUNNING_DAY)

function runningRows(signedIn: boolean): DailyMapRow[] {
    const top = LIVE.top.map(row => rowOn(row, LIVE.day!.day, RUNNING_DAY))
    const others = PAGE.rows
        .filter(row => !top.some(({ user_id }) => user_id === row.user_id))
        .slice(0, RUNNING.goal.players - top.length)
        .map((row, index) => ({ ...rowOn(row, PAGE.day.day, RUNNING_DAY), place: top.length + index + 1 }))
    return [...top, ...others].map(row => asViewer(row, signedIn))
}

function pastDay(index: number): DailyMapDay {
    return onDay(PAST.rows[index % PAST.rows.length].day, shiftDay(RUNNING_DAY, -1 - index))
}

function pastRows(day: DailyMapDay, signedIn: boolean): DailyMapRow[] {
    return PAGE.rows.slice(0, day.goal.players).map(row => asViewer(rowOn(row, PAGE.day.day, day.day), signedIn))
}

function pastEntry(index: number, signedIn: boolean): DailyMapPastDay {
    const day = pastDay(index)
    const rows = pastRows(day, signedIn)
    const own = rows.find(isViewer)
    return {
        day,
        winner: day.state === 'cancelled' ? null : rows[0] ?? null,
        me: signedIn ? { done: Boolean(own), place: own?.place ?? null } : null,
    }
}

function today(signedIn: boolean): DailyMapToday {
    const rows = runningRows(signedIn)
    const previous = pastDay(0)
    return {
        ...LIVE,
        server_now: isoUtc(Date.now()),
        next_starts_at: RUNNING.ends_at,
        day: RUNNING,
        top: rows.slice(0, LIVE.top.length),
        me: signedIn ? { ...LIVE.me!, row: rows.find(isViewer)!, month: { ...LIVE.me!.month, key: RUNNING_MONTH } } : null,
        previous: { day: previous, top: pastRows(previous, signedIn).slice(0, 3) },
    }
}

function lastSegment(url: URL): string {
    return decodeURIComponent(requestPath(url).split('/').at(-1)!)
}

function refused(code: DailyMapErrorCode): FixtureReply {
    const { status, body } = dailyMapError(code)
    return { status, json: body }
}

function pageOf<Row>(rows: readonly Row[], url: URL): Row[] {
    const limit = Number(url.searchParams.get('limit') ?? 50)
    const offset = Number(url.searchParams.get('offset') ?? 0)
    return rows.slice(offset, offset + limit)
}

function searched<Row extends { alias: string | null }>(rows: readonly Row[], url: URL): { total: number; rows: Row[] } {
    const search = url.searchParams.get('search')?.toLowerCase() ?? ''
    const found = rows.filter(row => (row.alias ?? '').toLowerCase().includes(search))
    return { total: found.length, rows: pageOf(found, url) }
}

function daysReply(url: URL, signedIn: boolean): FixtureReply {
    const rows = Array.from({ length: PAST.total }, (_, index) => pastEntry(index, signedIn))
    return ok({ total: PAST.total, rows: pageOf(rows, url) })
}

function dayReply(url: URL, signedIn: boolean): FixtureReply {
    const key = lastSegment(url)
    const known = /^\d{4}-\d{2}-\d{2}$/.test(key) && key >= FIRST_DAY && key <= RUNNING_DAY && !Number.isNaN(Date.parse(key))
    if (!known) return refused('daily_map_day_not_found')
    const day = key === RUNNING_DAY ? RUNNING : pastDay(daysBetween(key, RUNNING_DAY) - 1)
    const rows = key === RUNNING_DAY ? runningRows(signedIn) : pastRows(day, signedIn)
    return ok({ day, ...searched(rows, url), me: rows.find(isViewer) ?? null })
}

function byAlias(a: string | null, b: string | null): number {
    if (a === null || b === null) return Number(a === null) - Number(b === null)
    return a.localeCompare(b, 'en')
}

function boardRows(board: DailyMapBoard, signedIn: boolean): DailyMapBoardRow[] {
    const { rows, me, total } = dailyMapFixture(BOARD_FIXTURES[board])
    const listed = me && !rows.some(row => row.user_id === me.user_id) ? [...rows, me] : rows
    const last = listed[listed.length - 1]
    const others = Array.from({ length: total - listed.length }, (_, index) => {
        const value = Math.max(1, last.value - Math.floor(index / 4))
        return {
            place: 0,
            user_id: syntheticId(index + 1),
            alias: person(index).alias,
            active_title: null,
            value,
            longest: board === 'streak' ? value + (index % 5) : null,
            wins: 0,
        }
    })
    const sorted = [...listed, ...others]
        .map(row => asViewer(row, signedIn))
        .sort((a, b) => b.value - a.value || b.wins - a.wins || byAlias(a.alias, b.alias))
    return sorted.map(row => ({ ...row, place: sorted.findIndex(({ value }) => value === row.value) + 1 }))
}

function isBoard(name: string): name is DailyMapBoard {
    return Object.hasOwn(BOARD_FIXTURES, name)
}

function leaderboardReply(url: URL, signedIn: boolean): FixtureReply {
    const board = lastSegment(url)
    if (!isBoard(board)) return refused('daily_map_board_not_found')
    const month = url.searchParams.get('month') ?? RUNNING_MONTH
    if (board === 'month' && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > RUNNING_MONTH)) return refused('daily_map_month_invalid')
    const rows = boardRows(board, signedIn)
    return ok({ board, month: board === 'month' ? month : null, ...searched(rows, url), me: rows.find(isViewer) ?? null })
}

function userReply(url: URL): FixtureReply {
    const user = dailyMapFixture('user')
    return ok({ ...user, user_id: lastSegment(url), month: { ...user.month, key: RUNNING_MONTH } })
}

function mapDaysReply(url: URL, set: FixtureSet | null): FixtureReply {
    const map = lastSegment(url)
    const served = set && dataFrom(set).api(`/maps/${encodeURIComponent(map)}`) as Partial<MapEntry> | undefined
    if ((served?.required_players ?? 1) > 1) return ok({ map, days: [] })
    const { days } = dailyMapFixture('mapDays')
    const newest = days[0].day
    return ok({
        map,
        days: days.map(entry => {
            const day = shiftDay(entry.day, daysBetween(newest, RUNNING_DAY))
            return { ...entry, day, winner: entry.winner && rowOn(entry.winner, entry.day, day) }
        }),
    })
}

function staffOverview(): DailyMapStaffOverview {
    const overview = dailyMapFixture('admin')
    const moved = (day: string) => shiftDay(day, daysBetween(overview.today!.day.day, RUNNING_DAY))
    const planned = <Day extends { day: string; starts_at: string }>(entry: Day): Day => {
        const day = moved(entry.day)
        return { ...entry, day, starts_at: isoUtc(startOf(day)) }
    }
    return {
        ...overview,
        today: { ...overview.today!, day: RUNNING },
        next: planned(overview.next!),
        planned: overview.planned.map(planned),
        plannable: { from: moved(overview.plannable.from), to: moved(overview.plannable.to) },
        exclusions: overview.exclusions.map((entry, index) => ({ ...entry, excluded_at: isoUtc(NOW - (index * 20 + 1) * MS_PER_DAY) })),
        settings: { ...overview.settings, bonus_from: FIRST_DAY.slice(0, 7) },
    }
}

function publicRoutes(signedIn: boolean, set: FixtureSet | null): FixtureRoute[] {
    return [
        { host: 'api', path: '/v2/daily-map/today', reply: () => ok(today(signedIn)) },
        { host: 'api', path: '/v2/daily-map/days', reply: url => daysReply(url, signedIn) },
        { host: 'api', path: /^\/v2\/daily-map\/days\/[^/]+$/, reply: url => dayReply(url, signedIn) },
        { host: 'api', path: /^\/v2\/daily-map\/leaderboards\/[^/]+$/, reply: url => leaderboardReply(url, signedIn) },
        { host: 'api', path: /^\/v2\/daily-map\/users\/[^/]+$/, reply: userReply },
        { host: 'api', path: /^\/v2\/daily-map\/maps\/[^/]+$/, reply: url => mapDaysReply(url, set) },
    ]
}

const STAFF_ROUTES: FixtureRoute[] = ['', ...STAFF_WRITES.map(write => `/${write}`)]
    .map(path => ({ host: 'api', path: `/admin/daily-map${path}`, reply: () => ok(staffOverview()) }))

export function withDailyMap(set: FixtureSet): FixtureSet {
    if (!EXTENDED_SETS.includes(set.name)) return set
    return {
        ...set,
        routes: [
            ...set.routes,
            ...publicRoutes(SIGNED_IN_SETS.includes(set.name), set),
            ...(set.name === 'admin' ? STAFF_ROUTES : []),
        ],
    }
}

export const DAILY_MAP_SET: FixtureSet = { name: 'daily-map', routes: publicRoutes(false, null) }
