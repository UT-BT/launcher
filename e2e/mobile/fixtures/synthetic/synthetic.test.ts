import { describe, expect, it } from 'vitest'
import type {
    CapDetail,
    LeaderboardEntry,
    PlayerListRow,
    RushMapPoints,
    RushRatings,
    RushRisingPeriod,
    RushScorePeriod,
    RushUser,
    RushUserHistory,
    RushUserMaps,
    RushWinners,
    UserSummary,
} from '../../../../app/utils/api'
import { CAP_ID } from '../../manifest/cap-detail'
import { PLAYER_ID } from '../../manifest/player-detail'
import { dataFrom, replyFor } from '../data'
import { fixtureSetNamed, RECORDED_SETS } from '../index'
import { recordedFixtureSet } from '../recording'
import type { FixtureRoute } from '../types'
import { SYNTHETIC_ID_PREFIX, VIEWER } from './people'
import { SYNTHETIC_SETS } from './index'

const DOCUMENTATION_RANGES = ['192.0.2.', '198.51.100.', '203.0.113.']
const RECORDED_PATHS = new Set(RECORDED_SETS.flatMap(set => recordedFixtureSet(set).routes.map(route => `${route.host} ${String(route.path)}`)))

function samplePath(pattern: RegExp): string {
    return pattern.source
        .replace(/^\^|\$$/g, '')
        .replace(/\\d\+/g, '1')
        .replace(/\[\^\/\]\+/g, 'sample')
        .replace(/\\\//g, '/')
}

function bodyOf(route: FixtureRoute): unknown {
    const path = typeof route.path === 'string' ? route.path : samplePath(route.path)
    const url = new URL(`https://${route.host}.utbt.net${path}?limit=50&offset=0`)
    if (typeof route.path !== 'string') expect(route.path.test(path), `no sample path for ${route.path}`).toBe(true)
    return typeof route.reply === 'function' ? route.reply(url).json : route.reply.json
}

function syntheticRoutes(): { where: string; body: unknown }[] {
    return SYNTHETIC_SETS.flatMap(set => set.routes
        .filter(route => !RECORDED_PATHS.has(`${route.host} ${String(route.path)}`))
        .map(route => ({ where: `${set.name} ${String(route.path)}`, body: bodyOf(route) })))
}

function strings(value: unknown, keys: string[] = []): { keys: string[]; value: string }[] {
    if (typeof value === 'string') return [{ keys, value }]
    if (typeof value === 'number' && Number.isInteger(value)) return [{ keys, value: String(value) }]
    if (Array.isArray(value)) return value.flatMap(item => strings(item, keys))
    if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, item]) => strings(item, [...keys, key]))
    return []
}

const ROUTES = syntheticRoutes()
const VALUES = ROUTES.flatMap(({ where, body }) => strings(body).map(entry => ({ where, ...entry })))

describe('synthetic fixture sets', () => {
    it('serve data for every route', () => {
        expect(ROUTES.length).toBeGreaterThan(40)
        for (const { where, body } of ROUTES) expect(body, where).toBeDefined()
    })

    it('use only documentation IP ranges', () => {
        const ips = VALUES.flatMap(({ where, value }) => (value.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g) ?? []).map(ip => ({ where, ip })))
        expect(ips.length).toBeGreaterThan(0)
        for (const { where, ip } of ips) expect(DOCUMENTATION_RANGES.some(range => ip.startsWith(range)), `${where}: ${ip}`).toBe(true)
    })

    it('use only obviously fake hardware ids', () => {
        const hwids = VALUES.filter(({ keys, value }) => {
            const key = keys[keys.length - 1] ?? ''
            return /hwid/i.test(key) || (key === 'value' && keys.some(parent => /hwid/i.test(parent))) || (/hwid/i.test(value) && key !== 'type')
        })
        expect(hwids.length).toBeGreaterThan(0)
        for (const { where, value } of hwids) expect(value, where).toMatch(/^FAKE-HWID-\d{4}-0000-0000-TEST$/)
    })

    it('use only synthetic player ids', () => {
        const ids = VALUES.filter(({ value }) => /^\d{15,20}$/.test(value))
        expect(ids.length).toBeGreaterThan(0)
        for (const { where, value } of ids) expect(value.startsWith(SYNTHETIC_ID_PREFIX), `${where}: ${value}`).toBe(true)
    })

    it('hold no email addresses or tokens', () => {
        for (const { where, value } of VALUES) {
            expect(value, where).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/)
            expect(value, where).not.toMatch(/^eyJ|^bearer /i)
        }
    })
})

function rushData(name: string) {
    return dataFrom(fixtureSetNamed(name)!)
}

describe('rush routes of the fixture sets', () => {
    it('page and search the ranking', () => {
        const data = rushData('rush-rating')
        const second = data.api('/v2/rush/ratings', 'limit=25&offset=40') as RushRatings
        const found = data.api('/v2/rush/ratings', 'limit=25&offset=0&search=bravo') as RushRatings

        expect(second.total).toBe(812)
        expect(second.rows.map(row => row.rank)).toEqual(Array.from({ length: 25 }, (_, index) => index + 41))
        expect(second.rows.every((row, index) => index === 0 || row.rating < second.rows[index - 1].rating)).toBe(true)
        expect(found.rows.map(row => row.alias)).toEqual(['Bravo', 'Bravo-2'])
        expect([found.total, found.rows[0].rank]).toEqual([2, 2])
        expect((data.api('/v2/rush/ratings', 'limit=200&offset=800') as RushRatings).rows).toHaveLength(12)
    })

    it('answer both races of the month, the year and the winners', () => {
        const data = rushData('rush-rating')
        const score = data.api('/v2/rush/periods/current-month', 'limit=10&offset=0') as RushScorePeriod
        const rising = data.api('/v2/rush/periods/current-month', 'race=rising&limit=10&offset=10') as RushRisingPeriod
        const year = data.api('/v2/rush/periods/current-year') as RushScorePeriod
        const winners = data.api('/v2/rush/winners', 'limit=2&offset=1') as RushWinners

        expect([score.race, score.total, score.rows.length]).toEqual(['score', 42, 10])
        expect([rising.race, rising.rows[0].rank]).toEqual(['rising', 11])
        expect(year.rows).toHaveLength(42)
        expect([winners.total, winners.periods.map(period => period.key)]).toEqual([3, ['2027-12', '2027-11']])
    })

    it('keep the current month and year open, whatever day the set loads', () => {
        const data = rushData('rush-rating')
        const now = Math.max(Date.now(), Date.parse('2027-01-15T12:00:00Z'))
        const month = data.api('/v2/rush/periods/current-month') as RushScorePeriod
        const year = data.api('/v2/rush/periods/current-year') as RushScorePeriod

        for (const period of [month, year]) {
            expect(period.state).toBe('open')
            expect(Date.parse(period.starts_at)).toBeLessThanOrEqual(now)
            expect(Date.parse(period.ends_at)).toBeGreaterThan(now)
            expect(Date.parse(period.awards_at) - Date.parse(period.ends_at)).toBe(86_400_000)
        }
        expect([month.key, year.key]).toEqual([month.starts_at.slice(0, 7), year.starts_at.slice(0, 4)])
        expect((data.api(`/v2/rush/periods/${month.key}`) as RushScorePeriod).starts_at).toBe(month.starts_at)
        expect((data.api('/v2/rush/users/101') as RushUser).month.key).toBe(month.key)
    })

    it('refuse a period that does not exist and the rising race of a year', () => {
        const set = fixtureSetNamed('rush-rating')!
        const reply = (path: string) => replyFor(set, new URL(`https://api.utbt.net/v2/rush/periods/${path}`))

        for (const key of ['2026-12', '2027-13', '2099-01', 'soon']) expect(reply(key), key).toMatchObject({ status: 404, json: { code: 'rush_period_not_found' } })
        expect(reply('current-year?race=rising')).toMatchObject({ status: 400, json: { code: 'rush_race_not_available' } })
    })

    it('answer the winners for Home, signed in and signed out', () => {
        for (const name of ['home', 'home-signed-in']) expect((rushData(name).api('/v2/rush/winners') as RushWinners).holders, name).toHaveLength(3)
    })

    it('give the signed-in viewer a rating and no title to ask about', () => {
        const data = rushData('home-signed-in')
        const summary = data.api(`/v2/summary/user/${VIEWER.id}`) as UserSummary
        const user = data.api(`/v2/rush/users/${VIEWER.id}`) as RushUser

        expect(summary.rush).toMatchObject({ rating: user.rating, rank: user.rank, maps_counted: user.maps_counted })
        expect([user.user_id, user.held_titles]).toEqual([VIEWER.id, []])
    })

    it('rank every player of the Players page', () => {
        for (const offset of [0, 10]) {
            const rows = rushData('players').api('/v2/players', `limit=10&offset=${offset}&order=asc&sort=rush_rank`) as PlayerListRow[]
            expect(rows.map(row => row.rush_rank)).toEqual(Array.from({ length: 10 }, (_, index) => offset + index + 1))
            for (const row of rows) expect(row.rush_rating).toBeGreaterThan(0)
        }
    })

    it('fill the profile, with dates that follow today', () => {
        const data = rushData('player-detail')
        const user = data.api(`/v2/rush/users/${PLAYER_ID}`) as RushUser
        const { rows } = data.api(`/v2/rush/users/${PLAYER_ID}/maps`) as RushUserMaps
        const { days } = data.api(`/v2/rush/users/${PLAYER_ID}/history`) as RushUserHistory

        expect((data.api(`/v2/summary/user/${PLAYER_ID}`) as UserSummary).rush).toMatchObject({ rating: user.rating, rank: 1 })
        expect([user.user_id, user.trophies.length]).toEqual([PLAYER_ID, 3])
        expect(rows).toHaveLength(250)
        for (const row of rows) expect(Math.floor((Date.now() - Date.parse(row.set_at)) / 86_400_000)).toBe(row.age_days)
        expect(days.at(-1)).toEqual({ day: new Date().toISOString().slice(0, 10), rating: user.rating, rank: 1 })
        expect(days.map(entry => entry.day)).toEqual(days.map(entry => entry.day).toSorted())
    })

    it('score the players of the recorded map by their best certified time, and nobody on a team map', () => {
        const data = rushData('maps-detail')
        const points = data.api('/v2/rush/maps/CTF-BT-HumanResources') as RushMapPoints
        const players = (data.api('/caps/leaderboard/map/CTF-BT-HumanResources') as LeaderboardEntry[]).map(entry => String(entry.user))

        expect(points.players).toBe(points.rows.length)
        expect(points.rows.length).toBeGreaterThan(1)
        expect(points.rows.map(row => row.place)).toEqual(points.rows.map((_, index) => index + 1))
        for (const row of points.rows) expect(players).toContain(row.user_id)
        expect(data.api('/v2/rush/maps/CTF-BT-II-SkaarjInvasion-vF2')).toEqual({ map: 'CTF-BT-II-SkaarjInvasion-vF2', players: 0, rows: [] })
    })

    it('give the recorded cap the points of its place', () => {
        const data = rushData('cap-detail')
        const { cap, rush } = data.api(`/caps/${CAP_ID}/detail`) as CapDetail
        const points = data.api(`/v2/rush/maps/${cap.map}`) as RushMapPoints
        const row = points.rows.find(candidate => candidate.cap_id === CAP_ID)!

        expect(rush).toEqual({ place: row.place, players: points.players, place_points: row.place_points })
    })

    it('still serve everything the sets served before', () => {
        for (const name of ['home', 'players', 'player-detail', 'maps-detail', 'cap-detail']) {
            const before = recordedFixtureSet(name).routes.map(route => `${route.host} ${String(route.path)}`)
            expect(fixtureSetNamed(name)!.routes.slice(0, before.length).map(route => `${route.host} ${String(route.path)}`), name).toEqual(before)
        }
    })

    it('follow a stress variant', () => {
        expect((rushData('rush-rating~single-row').api('/v2/rush/ratings') as RushRatings).rows).toHaveLength(1)
        expect((rushData('player-detail~empty').api(`/v2/rush/users/${PLAYER_ID}/maps`) as RushUserMaps).rows).toEqual([])
    })
})
