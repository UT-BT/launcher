import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import mapPointsFile from './rushRating/map_points.json'
import mapPointsEmptyFile from './rushRating/map_points_empty.json'
import periodErrorsFile from './rushRating/period_errors.json'
import periodMonthFinalFile from './rushRating/period_month_final.json'
import periodMonthOpenFile from './rushRating/period_month_open.json'
import periodMonthProvisionalFile from './rushRating/period_month_provisional.json'
import periodMonthRisingFile from './rushRating/period_month_rising.json'
import periodYearOpenFile from './rushRating/period_year_open.json'
import ratingsFile from './rushRating/ratings.json'
import ratingsEmptyFile from './rushRating/ratings_empty.json'
import ratingsSignedInFile from './rushRating/ratings_signed_in.json'
import userFile from './rushRating/user.json'
import userHistoryFile from './rushRating/user_history.json'
import userMapsFile from './rushRating/user_maps.json'
import userUnrankedFile from './rushRating/user_unranked.json'
import winnersFile from './rushRating/winners.json'
import winnersEmptyFile from './rushRating/winners_empty.json'
import winnersProvisionalFile from './rushRating/winners_provisional.json'
import type { Loose } from './recapFixtures'
import {
    RUSH_PERIOD_ERRORS_FILE,
    RUSH_RATING_FIXTURES,
    rushPeriodErrorResponse,
    rushPeriodErrors,
    rushRatingFixture,
    rushRatingFixtureResponse,
    type RushPeriodErrorEntry,
    type RushRatingFixtureName,
} from './rushRatingFixtures'
import {
    RUSH_KINDS,
    RUSH_PERIOD_ERROR_CODES,
    RUSH_PERIOD_STATES,
    type ActiveTitle,
    type RushAwardedPeriod,
    type RushHeldTitle,
    type RushHistoryDay,
    type RushHolder,
    type RushMapPoints,
    type RushMapPointsRow,
    type RushPeriodWinner,
    type RushProvisionalWinner,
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
} from '@/app/utils/api'

interface Envelope<T> {
    success: boolean
    data: Loose<T>
}

const TYPED_FILES: Record<RushRatingFixtureName, unknown> = {
    mapPoints: mapPointsFile satisfies Envelope<RushMapPoints>,
    mapPointsEmpty: mapPointsEmptyFile satisfies Envelope<RushMapPoints>,
    periodMonthFinal: periodMonthFinalFile satisfies Envelope<RushScorePeriod>,
    periodMonthOpen: periodMonthOpenFile satisfies Envelope<RushScorePeriod>,
    periodMonthProvisional: periodMonthProvisionalFile satisfies Envelope<RushScorePeriod>,
    periodMonthRising: periodMonthRisingFile satisfies Envelope<RushRisingPeriod>,
    periodYearOpen: periodYearOpenFile satisfies Envelope<RushScorePeriod>,
    ratings: ratingsFile satisfies Envelope<RushRatings>,
    ratingsEmpty: ratingsEmptyFile satisfies Envelope<RushRatings>,
    ratingsSignedIn: ratingsSignedInFile satisfies Envelope<RushRatings>,
    user: userFile satisfies Envelope<RushUser>,
    userHistory: userHistoryFile satisfies Envelope<RushUserHistory>,
    userMaps: userMapsFile satisfies Envelope<RushUserMaps>,
    userUnranked: userUnrankedFile satisfies Envelope<RushUser>,
    winners: winnersFile satisfies Envelope<RushWinners>,
    winnersEmpty: winnersEmptyFile satisfies Envelope<RushWinners>,
    winnersProvisional: winnersProvisionalFile satisfies Envelope<RushWinners>,
}

const TYPED_ERRORS = periodErrorsFile satisfies Loose<RushPeriodErrorEntry>[]

const FIXTURE_DIR = resolve(__dirname, 'rushRating')

const PINNED_SHA256: Record<string, string> = {
    'map_points.json': 'c9d459e3e07b887f5009ba5530aee55c38746f55cfc43a8c05f538a4cd9d5868',
    'map_points_empty.json': 'dc503825f235352753cf3e86c4307c1de672ac9a1196b9584b7a991832208ef2',
    'period_errors.json': '8ece93024f21cd6d7e587e63d750ea592b0f73f8f9d4ea43e2f4c57bcd7be12f',
    'period_month_final.json': 'cd93a5c7aeea3a357a0f6414a92e2786023057aa0ab0ab691031dc174942b889',
    'period_month_open.json': '67f2b0e6cb56e5c21475fe9bf17de69e0dfbef30a752be6769b2924c1be3d875',
    'period_month_provisional.json': 'dad9289267cb7b6ba3e9dee7b27f1ac03b8268f268397c67db93737013b51e95',
    'period_month_rising.json': '6a7d19619053f881267470618372c47dcc9ba3b405c9264d9038a88d0d5ee77b',
    'period_year_open.json': '49c6380a3ec846108ce256f59b86d3c5052f489db6b745226d5f3d2cc0483e5a',
    'ratings.json': 'd6a3c0f864f06cfa2871cfd0fb6c1ac2facbdb09d974038e56fe6c2e5b5b32bc',
    'ratings_empty.json': 'c5344717038331fcf0b20af3fd835d6395b32c152960827b0bb2ad825dfe6d12',
    'ratings_signed_in.json': 'b7afa0a1d31050ed2f1f4c188a3476f8aa2f8a9aa4471954f87d551e091431d0',
    'user.json': 'ee1f86ad2236ecb9432be12a3a26909db218cc1872f563c8c46ef2e09a8a9a0d',
    'user_history.json': '3f0388b4c6d88c5e9ff6ef82834be1a1ce96f4bea75ddfc8e149f9a89a25ae10',
    'user_maps.json': '021591b7f7c3fac8aa43f580dacdfd2c96959b83a5cc8611cd83db520e61cd6f',
    'user_unranked.json': 'df2cf9a2df9b5043a78b13ae3e5a21d94b8f2baf5602f5024383d5c0acb55cad',
    'winners.json': 'a0e0f878ff5dfbb8051b32ed0e6565a57fd1115d28c92a2cda8d29ffdd9ab838',
    'winners_empty.json': '7571c285344989007f3af0f5bf42b10877ccbc1eff6d71cebfbd3c4de71f9bb4',
    'winners_provisional.json': '2772f6f1387e076dc2bd7d6d865458acf4974d38aa6c82ba7cf2953b398a54c3',
}

type KeyMap<T> = Record<keyof T, true>

const RATINGS_KEYS = { calculated_at: true, total: true, rows: true, me: true } satisfies KeyMap<RushRatings>
const PLAYER_KEYS = { rank: true, user_id: true, alias: true, active_title: true } as const
const RATING_ROW_KEYS = {
    ...PLAYER_KEYS,
    rating: true,
    maps_counted: true,
    to_next: true,
    rank_change: true,
    firsts: true,
    podiums: true,
} satisfies KeyMap<RushRatingRow>
const SCORE_ROW_KEYS = { ...PLAYER_KEYS, score: true, maps_counted: true } satisfies KeyMap<Omit<RushScoreRow, 'bonus'>>
const RISING_ROW_KEYS = { ...PLAYER_KEYS, gained: true, rating_start: true, rating_end: true } satisfies KeyMap<RushRisingRow>
const PERIOD_KEYS = {
    key: true,
    kind: true,
    race: true,
    state: true,
    starts_at: true,
    ends_at: true,
    awards_at: true,
    calculated_at: true,
    total: true,
    rows: true,
    me: true,
} satisfies KeyMap<RushScorePeriod> & KeyMap<RushRisingPeriod>
const TITLE_KEYS = { id: true, name: true, rarity: true, color_r: true, color_g: true, color_b: true } satisfies KeyMap<RushTitle>
const ACTIVE_TITLE_KEYS = { name: true, rarity: true, color_r: true, color_g: true, color_b: true } satisfies KeyMap<ActiveTitle>
const WINNERS_KEYS = { holders: true, provisional: true, total: true, periods: true } satisfies KeyMap<RushWinners>
const PERIOD_WINNER_KEYS = { kind: true, user_id: true, alias: true, active_title: true, value: true, maps_counted: true } satisfies KeyMap<RushPeriodWinner>
const PROVISIONAL_KEYS = { ...PERIOD_WINNER_KEYS, period: true } satisfies KeyMap<RushProvisionalWinner>
const HOLDER_KEYS = { ...PROVISIONAL_KEYS, awarded_at: true, title: true } satisfies KeyMap<RushHolder>
const AWARDED_PERIOD_KEYS = { key: true, kind: true, winners: true } satisfies KeyMap<RushAwardedPeriod>
const USER_KEYS = {
    user_id: true,
    rating: true,
    rank: true,
    maps_counted: true,
    calculated_at: true,
    month: true,
    year: true,
    trophies: true,
    held_titles: true,
} satisfies KeyMap<RushUser>
const YEAR_KEYS = { key: true, score: true, rank: true, maps_counted: true } satisfies KeyMap<RushUserYear>
const MONTH_KEYS = { ...YEAR_KEYS, gained: true, rising_rank: true } satisfies KeyMap<Omit<RushUserMonth, 'bonus'>>
const TROPHY_KEYS = { kind: true, period: true, value: true, awarded_at: true } satisfies KeyMap<RushTrophy>
const HELD_TITLE_KEYS = { kind: true, period: true, awarded_at: true, selected: true, title: true } satisfies KeyMap<RushHeldTitle>
const USER_MAPS_KEYS = { total: true, rows: true } satisfies KeyMap<RushUserMaps>
const USER_MAP_KEYS = {
    map: true,
    place: true,
    players: true,
    place_points: true,
    current_points: true,
    cap_id: true,
    cap_time_seconds: true,
    set_at: true,
    age_days: true,
} satisfies KeyMap<RushUserMap>
const HISTORY_KEYS = { days: true } satisfies KeyMap<RushUserHistory>
const HISTORY_DAY_KEYS = { day: true, rating: true, rank: true } satisfies KeyMap<RushHistoryDay>
const MAP_POINTS_KEYS = { map: true, players: true, rows: true } satisfies KeyMap<RushMapPoints>
const MAP_POINTS_ROW_KEYS = { user_id: true, place: true, place_points: true, cap_id: true } satisfies KeyMap<RushMapPointsRow>

const ALL_NAMES = Object.keys(RUSH_RATING_FIXTURES) as RushRatingFixtureName[]
const SCORE_PERIODS = ['periodMonthOpen', 'periodMonthProvisional', 'periodMonthFinal', 'periodYearOpen'] as const

function fileText(file: string): string {
    return readFileSync(resolve(FIXTURE_DIR, file), 'utf8')
}

function expectKeys(value: object, keys: object) {
    expect(Object.keys(value).sort()).toEqual(Object.keys(keys).sort())
}

function expectEach(values: readonly object[], keys: object) {
    expect(values.length).toBeGreaterThan(0)
    for (const value of values) expectKeys(value, keys)
}

describe('rush rating fixtures', () => {
    it('lists every fixture file once, and every file is pinned', () => {
        const onDisk = readdirSync(FIXTURE_DIR).filter(file => file.endsWith('.json')).sort()

        expect([...ALL_NAMES.map(name => RUSH_RATING_FIXTURES[name].file), RUSH_PERIOD_ERRORS_FILE].sort()).toEqual(onDisk)
        expect(Object.keys(PINNED_SHA256).sort()).toEqual(onDisk)
    })

    it.each(Object.entries(PINNED_SHA256))('%s is unchanged', (file, hash) => {
        expect(createHash('sha256').update(readFileSync(resolve(FIXTURE_DIR, file))).digest('hex')).toBe(hash)
    })

    it.each(ALL_NAMES)('%s is a success envelope the getter and the response both serve', async name => {
        const body = JSON.parse(fileText(RUSH_RATING_FIXTURES[name].file)) as { success: boolean; data: unknown }
        const response = rushRatingFixtureResponse(name)

        expect(Object.keys(body).sort()).toEqual(['data', 'success'])
        expect(body.success).toBe(true)
        expect(rushRatingFixture(name)).toEqual(body.data)
        expect(RUSH_RATING_FIXTURES[name].body).toEqual(TYPED_FILES[name])
        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual(body)
    })

    it('hands out copies, so a test cannot change the fixture for the next one', () => {
        rushRatingFixture('ratings').rows.length = 0
        rushPeriodErrors()[0].status = 500

        expect(rushRatingFixture('ratings').rows).toHaveLength(50)
        expect(rushPeriodErrors()[0].status).toBe(404)
    })

    it('holds one error per code, with a not found for each kind of bad key', async () => {
        const errors = rushPeriodErrors()

        expect(errors).toEqual(TYPED_ERRORS)
        expect([...new Set(errors.map(entry => entry.body.code))]).toEqual([...RUSH_PERIOD_ERROR_CODES])
        expect(errors.map(entry => [entry.request, entry.status])).toEqual([
            ['/v2/rush/periods/2026-12', 404],
            ['/v2/rush/periods/2099-01', 404],
            ['/v2/rush/periods/2027-13', 404],
            ['/v2/rush/periods/2027?race=rising', 400],
        ])
        for (const entry of errors) expect(Object.keys(entry.body).sort()).toEqual(['code', 'error', 'success'])
        const response = rushPeriodErrorResponse('rush_race_not_available')
        expect(response.status).toBe(400)
        await expect(response.json()).resolves.toMatchObject({ success: false, code: 'rush_race_not_available' })
    })
})

describe('rush rating contract keys', () => {
    it('match for the ranking', () => {
        for (const name of ['ratings', 'ratingsEmpty', 'ratingsSignedIn'] as const) expectKeys(rushRatingFixture(name), RATINGS_KEYS)
        const { rows, me } = rushRatingFixture('ratingsSignedIn')
        expectEach([...rows, me!], RATING_ROW_KEYS)
    })

    it('match for the periods', () => {
        for (const name of SCORE_PERIODS) {
            const period = rushRatingFixture(name)
            expectKeys(period, PERIOD_KEYS)
            expectEach(period.rows, SCORE_ROW_KEYS)
            expect(RUSH_PERIOD_STATES).toContain(period.state)
        }
        const rising = rushRatingFixture('periodMonthRising')
        expectKeys(rising, PERIOD_KEYS)
        expectEach(rising.rows, RISING_ROW_KEYS)
    })

    it('match for the winners', () => {
        const winners = rushRatingFixture('winners')
        const provisional = rushRatingFixture('winnersProvisional')

        expectKeys(winners, WINNERS_KEYS)
        expectEach(winners.holders, HOLDER_KEYS)
        expectEach(winners.holders.map(holder => holder.title), TITLE_KEYS)
        expectEach(winners.periods, AWARDED_PERIOD_KEYS)
        expectEach(winners.periods.flatMap(period => period.winners), PERIOD_WINNER_KEYS)
        expectEach(provisional.provisional, PROVISIONAL_KEYS)
        expect(winners.holders.map(holder => holder.kind)).toEqual([...RUSH_KINDS])
    })

    it('match for the player, the maps and the history', () => {
        for (const name of ['user', 'userUnranked'] as const) {
            const user = rushRatingFixture(name)
            expectKeys(user, USER_KEYS)
            expectKeys(user.month, MONTH_KEYS)
            expectKeys(user.year, YEAR_KEYS)
        }
        const user = rushRatingFixture('user')
        expectEach(user.trophies, TROPHY_KEYS)
        expectEach(user.held_titles, HELD_TITLE_KEYS)
        expectEach(user.held_titles.map(held => held.title), TITLE_KEYS)
        expectKeys(rushRatingFixture('userMaps'), USER_MAPS_KEYS)
        expectEach(rushRatingFixture('userMaps').rows, USER_MAP_KEYS)
        expectKeys(rushRatingFixture('userHistory'), HISTORY_KEYS)
        expectEach(rushRatingFixture('userHistory').days, HISTORY_DAY_KEYS)
    })

    it('match for the map points', () => {
        for (const name of ['mapPoints', 'mapPointsEmpty'] as const) expectKeys(rushRatingFixture(name), MAP_POINTS_KEYS)
        expectEach(rushRatingFixture('mapPoints').rows, MAP_POINTS_ROW_KEYS)
    })

    it('give every worn title the fields the player display reads', () => {
        const titles = rushRatingFixture('ratings').rows.flatMap(row => row.active_title ?? [])

        expect(titles.length).toBeGreaterThan(0)
        for (const title of titles) expect(Object.keys(title)).toEqual(expect.arrayContaining(Object.keys(ACTIVE_TITLE_KEYS)))
    })
})

describe('rush rating fixture cases', () => {
    it('has a signed-in player who is not on the page', () => {
        const { rows, me } = rushRatingFixture('ratingsSignedIn')

        expect(me?.rank).toBe(137)
        expect(rows.some(row => row.user_id === me?.user_id)).toBe(false)
    })

    it('has nothing before the first calculation and before the first award', () => {
        expect(rushRatingFixture('ratingsEmpty')).toEqual({ calculated_at: null, total: 0, rows: [], me: null })
        expect(rushRatingFixture('winnersEmpty')).toEqual({ holders: [], provisional: [], total: 0, periods: [] })
    })

    it('leaves the month leader out of the rising race', () => {
        const [leader] = rushRatingFixture('periodMonthOpen').rows

        expect(rushRatingFixture('periodMonthRising').rows.map(row => row.user_id)).not.toContain(leader.user_id)
    })

    it('awards two months and a year, newest first', () => {
        expect(rushRatingFixture('winners').periods.map(period => period.key)).toEqual(['2027', '2027-12', '2027-11'])
    })

    it('has a player with trophies who holds a title without wearing it', () => {
        const user = rushRatingFixture('user')

        expect(user.trophies).toHaveLength(3)
        expect(user.held_titles.map(held => [held.kind, held.selected])).toEqual([['month', false], ['year', true]])
    })

    it('covers at least sixty days of history and the full 250 maps, aged and fresh', () => {
        const { rows } = rushRatingFixture('userMaps')

        expect(rushRatingFixture('userHistory').days.length).toBeGreaterThanOrEqual(60)
        expect(rows).toHaveLength(250)
        expect(rows.some(row => row.place_points === 100 && row.current_points === 25)).toBe(true)
        expect(rows.some(row => row.place_points === row.current_points)).toBe(true)
    })

    it('names only made-up players and maps', () => {
        const players = [...rushRatingFixture('ratings').rows, ...rushRatingFixture('periodMonthRising').rows, ...rushRatingFixture('winners').holders]
        const maps = [...rushRatingFixture('userMaps').rows.map(row => row.map), rushRatingFixture('mapPoints').map]

        for (const player of players) expect(player.user_id).toMatch(/^\d{3}$/)
        for (const map of maps) expect(map).toMatch(/^CTF-BT-(Test|Example|\(TST\)Tester)/)
    })
})
