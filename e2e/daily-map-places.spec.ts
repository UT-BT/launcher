import { expect, test, type Locator, type Page } from '@playwright/test'
import type { MapMetadata, RushScorePeriod, RushUser } from '../app/utils/api'
import type { DailyMapMapDays, DailyMapToday, DailyMapUser } from '../app/utils/dailyMapApi'
import { dailyMapFixture } from '../app/utils/fixtures/dailyMapFixtures'
import { rushRatingFixture } from '../app/utils/fixtures/rushRatingFixtures'
import { horizontalOverflow } from './layout'

const USER_ID = '101'
const MAP = 'CTF-BT-Example'
const PHONE = { width: 360, height: 780 }
const WIDE = { width: 1920, height: 1000 }
const LABEL = 'Map of the Day'
const BONUS_RULE = 'Map of the Day adds up to 100 points.'

const DAY_PATHS = /\/v2\/daily-map\//
const RUSH_RESULTS: RushUser = { ...rushRatingFixture('user'), user_id: USER_ID }

const MAP_DETAILS: MapMetadata = {
    name: MAP,
    added: '2026-01-01T00:00:00Z',
    difficulty: 3,
    active: true,
    tags: '',
    author: 'Alpha',
    required_players: 1,
}

const SUMMARY = {
    profile: { id: USER_ID, alias: 'Alpha', registered_at: '2024-01-01T00:00:00Z', flag: null, utbt_role: 0 },
    medals: { user_id: USER_ID, world_records: 2, champion_medals: 3 },
    counts: { total_caps: 12, verified_caps: 8, disallowed_caps: 0, unique_maps: 5, uncapped_maps: 2, wr_count: 2 },
    recentCaps: [],
    recentWrs: [],
    rush: { rating: 23011.2, rank: 1, maps_counted: 250, rank_change: 1, firsts: 214, podiums: 410 },
}

interface Served {
    user?: DailyMapUser
    mapDays?: DailyMapMapDays
    today?: DailyMapToday
    results?: RushUser
    period?: RushScorePeriod
    rush?: null
    dailyMapDown?: boolean
}

async function serve(page: Page, served: Served = {}) {
    const answers: Record<string, unknown> = {
        [`/v2/summary/user/${USER_ID}`]: served.rush === null ? { ...SUMMARY, rush: null } : SUMMARY,
        [`/v2/summary/user/${USER_ID}/activity`]: { items: [] },
        [`/v2/summary/user/${USER_ID}/caps`]: { total: 0, items: [] },
        [`/v2/rush/users/${USER_ID}`]: served.results ?? RUSH_RESULTS,
        [`/v2/rush/users/${USER_ID}/maps`]: { total: 0, rows: [] },
        [`/v2/rush/users/${USER_ID}/history`]: { days: [] },
        '/v2/rush/winners': rushRatingFixture('winnersEmpty'),
        '/v2/daily-map/today': served.today ?? dailyMapFixture('todayNone'),
        [`/v2/daily-map/users/${USER_ID}`]: served.user ?? { ...dailyMapFixture('userEmpty'), user_id: USER_ID },
        [`/v2/daily-map/maps/${MAP}`]: served.mapDays ?? { map: MAP, days: [] },
        [`/maps/${MAP}`]: MAP_DETAILS,
        '/maps': [MAP_DETAILS],
        '/maps/count': { count: 1 },
    }
    await page.addInitScript(() => localStorage.setItem('utbt:analyticsConsent:v1', 'denied'))
    await page.route(/https:\/\/(api|gateway)\.utbt\.net\/.*/, async route => {
        const url = new URL(route.request().url())
        if (url.hostname === 'gateway.utbt.net') return route.fulfill({ json: [] })
        const path = decodeURIComponent(url.pathname).replace(/\/$/, '')
        if (served.dailyMapDown && DAY_PATHS.test(path)) return route.fulfill({ status: 500, json: { success: false, error: 'down' } })
        const period = /^\/v2\/rush\/periods\//.test(path)
        const data = period
            ? periodAnswer(url, served.period ?? rushRatingFixture('periodMonthOpen'))
            : answers[path] ?? (path.endsWith('/count') ? { count: 0 } : [])
        return route.fulfill({ json: { success: true, data } })
    })
}

function periodAnswer(url: URL, scores: RushScorePeriod) {
    if (url.searchParams.get('race') === 'rising') return rushRatingFixture('periodMonthRising')
    const search = url.searchParams.get('search')?.toLowerCase() ?? ''
    const rows = scores.rows.filter(row => (row.alias ?? '').toLowerCase().includes(search))
    return { ...scores, me: null, total: rows.length, rows }
}

function region(page: Page, name: string): Locator {
    return page.getByRole('main').getByRole('region', { name, exact: true })
}

function stat(section: Locator, label: string): Locator {
    return section.getByRole('term').filter({ hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::dd[1]')
}

async function openProfile(page: Page, served?: Served) {
    await serve(page, served)
    const read = page.waitForResponse(response => response.url().includes('/v2/daily-map/users/'))
    await page.goto(`/players/${USER_ID}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Alpha' })).toBeVisible()
    await read
}

async function openMap(page: Page, served?: Served) {
    await serve(page, served)
    const read = page.waitForResponse(response => response.url().includes('/v2/daily-map/maps/'))
    await page.goto(`/maps/${MAP}`)
    await expect(page.getByText('Medal Thresholds')).toBeVisible()
    await expect(page.getByText('No caps yet.')).toBeVisible()
    await read
}

async function openMonth(page: Page, period?: RushScorePeriod) {
    await page.clock.setFixedTime(new Date('2027-02-20T13:00:00Z'))
    await serve(page, { period })
    await page.goto('/rush-rating?tab=month')
    const race = region(page, 'Rusher of the Month')
    await expect(race.getByText('Alpha', { exact: true }).first()).toBeVisible()
    return race
}

test.describe('Profile', () => {
    test('shows the streaks, the maps done and the wins', async ({ page }) => {
        await openProfile(page, { user: dailyMapFixture('user') })
        const card = region(page, LABEL)
        await expect(stat(card, 'Current streak')).toHaveText('12 days')
        await expect(stat(card, 'Longest streak')).toHaveText('20 days')
        await expect(stat(card, 'Maps done')).toHaveText('34')
        await expect(stat(card, 'Wins')).toHaveText('3')
        await expect(card.getByRole('link', { name: LABEL })).toBeVisible()
    })

    test('tells how often the maps of a mapper were picked, next to their maps', async ({ page }) => {
        await openProfile(page, { user: { ...dailyMapFixture('userEmpty'), user_id: USER_ID, authored_days: 4 } })
        await expect(region(page, LABEL)).toHaveCount(0)
        await page.getByRole('button', { name: /^Maps Authored/ }).click()
        await expect(page.getByText('Map of the Day 4 times', { exact: true })).toBeVisible()
    })

    for (const { name, served } of [
        { name: 'a player without any day', served: {} },
        { name: 'a failed read', served: { dailyMapDown: true } },
    ] satisfies { name: string; served: Served }[]) {
        test(`shows nothing new for ${name}`, async ({ page }) => {
            await openProfile(page, served)
            await expect(page.getByText('Medals Earned')).toBeVisible()
            await page.getByRole('button', { name: /^Maps Authored/ }).click()
            await expect(page.getByText('Example', { exact: true }).filter({ visible: true }).first()).toBeVisible()
            await expect(page.getByRole('main')).not.toContainText(LABEL)
        })
    }

    test('gives the month its bonus as a number of its own', async ({ page }) => {
        await openProfile(page, { results: { ...dailyMapFixture('rushUserBonus'), user_id: USER_ID } })
        await page.getByRole('button', { name: 'Rush', exact: true }).click()
        const month = region(page, 'This month')
        await expect(stat(month, 'Score')).toHaveText('1,603')
        await expect(stat(month, LABEL)).toHaveText('+100')
        await expect(stat(region(page, 'This year'), LABEL)).toHaveCount(0)
    })

    test('opens the Rush tab for a player whose month holds the bonus alone', async ({ page }) => {
        const unranked = rushRatingFixture('userUnranked')
        const month = { ...unranked.month, rank: 3, score: 15, bonus: 15 }
        await openProfile(page, { rush: null, results: { ...unranked, user_id: USER_ID, month } })
        await page.getByRole('button', { name: 'Rush', exact: true }).click()
        await expect(stat(region(page, 'This month'), 'Score')).toHaveText('15')
        await expect(stat(region(page, 'This month'), LABEL)).toHaveText('+15')
    })

    test('leaves the month as it was without a bonus', async ({ page }) => {
        await openProfile(page)
        await page.getByRole('button', { name: 'Rush', exact: true }).click()
        await expect(region(page, 'This month').getByRole('term')).toHaveText(['Rank', 'Score', 'Maps', 'Rating gained'])
    })
})

test.describe('Map page', () => {
    const mapDays = dailyMapFixture('mapDays')
    const live = dailyMapFixture('todayLive')
    const today = { ...live, day: { ...live.day!, day: mapDays.days[0].day }, next_starts_at: '2028-02-16T18:00:00+00:00' }

    test('lists the days with their winner and players, and marks the running one', async ({ page }) => {
        await openMap(page, { mapDays, today })
        const days = region(page, LABEL).getByRole('listitem')
        await expect(days).toHaveText([/^Tue, Feb 15, 2028Today3 players$/, /^Tue, Feb 2, 202714 playersWinnerAlpha$/])
    })

    test('marks no day while another map is live', async ({ page }) => {
        await openMap(page, { mapDays, today: { ...live, day: { ...live.day!, day: '2028-02-16' }, next_starts_at: '2028-02-17T18:00:00+00:00' } })
        await expect(region(page, LABEL).getByRole('listitem')).toHaveCount(2)
        await expect(region(page, LABEL)).not.toContainText('Today')
    })

    test('never shows a day that has not started', async ({ page }) => {
        await openMap(page, { mapDays, today: { ...today, day: { ...today.day, day: '2028-02-14' }, next_starts_at: '2028-02-15T18:00:00+00:00' } })
        await expect(region(page, LABEL).getByRole('listitem')).toHaveText([/^Tue, Feb 2, 2027/])
    })

    for (const { name, served } of [
        { name: 'a map that never was Map of the Day', served: {} },
        { name: 'a failed read', served: { dailyMapDown: true } },
    ] satisfies { name: string; served: Served }[]) {
        test(`shows nothing new for ${name}`, async ({ page }) => {
            await openMap(page, served)
            await expect(page.getByRole('main')).not.toContainText(LABEL)
        })
    }
})

test.describe('Rush, This Month', () => {
    const bonus = dailyMapFixture('rushPeriodBonus')

    for (const { name, size } of [{ name: 'as the project opens it', size: null }, { name: 'at 360 px', size: PHONE }, { name: 'in the table of a wide screen', size: WIDE }]) {
        test(`shows the bonus next to the ranked total, ${name}`, async ({ page }) => {
            if (size) await page.setViewportSize(size)
            const race = await openMonth(page, bonus)
            const steps = race.getByRole('list', { name: /^Top 3/ }).getByRole('listitem')
            await expect(steps.nth(0)).toContainText(/Bravo\s*1,603\s*Score\s*15\/15\s*\+100 Map of the Day/)
            await expect(steps.nth(1)).toContainText(/Alpha\s*1,575\s*Score\s*15\/15\s*$/)
            await expect(steps.nth(2)).toContainText(/1,524\s*Score\s*15\/15\s*\+85 Map of the Day/)
            const rows = race.getByRole('list', { name: 'Rusher of the Month ranking', exact: true }).getByRole('listitem')
                .or(race.locator('tbody tr')).filter({ visible: true })
            await expect(rows).toHaveCount(3)
            for (const [index, texts] of [[/^1,517$/, /^\+35 Map of the Day$/], [/^862$/, /^\+60 Map of the Day$/], [/^15$/, /^0\/15/, /^\+15 Map of the Day$/]].entries()) {
                for (const text of texts) await expect(rows.nth(index).getByText(text).filter({ visible: true })).toHaveCount(1)
            }
            await expect(race).toContainText(BONUS_RULE)
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1)
            const clipped = await race.evaluate(root => [root, ...root.querySelectorAll('li, td, article, [role="listitem"], section > div')]
                .filter(element => element.scrollWidth - element.clientWidth > 1).map(element => element.className))
            expect(clipped).toEqual([])
        })
    }

    test('keeps the rule during a search for a player without a bonus, also after Back', async ({ page }) => {
        const race = await openMonth(page, bonus)
        await expect(race).toContainText(BONUS_RULE)
        await race.getByRole('textbox', { name: 'Search for a rusher' }).fill('alpha')
        await expect(race.getByText('#2', { exact: true })).toBeVisible()
        await expect(race).toContainText(BONUS_RULE)
        await expect(race).not.toContainText('+')
        await race.getByText('Alpha', { exact: true }).filter({ visible: true }).first().click()
        await expect(page).toHaveURL(/\/players\//)
        await page.goBack()
        await expect(race.getByText('#2', { exact: true })).toBeVisible()
        await expect(race).toContainText(BONUS_RULE)
    })

    test('looks the same with a bonus of 0 as with an answer that has none', async ({ page }) => {
        const plain = rushRatingFixture('periodMonthOpen')
        const shown = async (period: RushScorePeriod) => {
            const race = await openMonth(page, period)
            await expect(race).not.toContainText(LABEL)
            return race.innerHTML()
        }
        const without = await shown(plain)
        await page.unrouteAll({ behavior: 'ignoreErrors' })
        expect(await shown({ ...plain, rows: plain.rows.map(row => ({ ...row, bonus: 0 })) })).toBe(without)
    })
})
