import { expect, test, type Locator, type Page } from '@playwright/test'
import type { RushHistoryDay, RushUser, RushUserMaps, UserSummaryRush } from '../app/utils/api'
import { DAY_MS } from '../app/utils/chartBuckets'
import { rushRatingFixture } from '../app/utils/fixtures/rushRatingFixtures'
import { horizontalOverflow } from './layout'

const USER_ID = '101'
const RATED: UserSummaryRush = { rating: 23011.2, rank: 1, maps_counted: 250 }
const FAILS = 'fails'

interface Profile {
    rush?: UserSummaryRush
    results?: RushUser | typeof FAILS
    maps?: RushUserMaps | typeof FAILS
    history?: RushHistoryDay[] | typeof FAILS
}

const UNRANKED_USER: RushUser = { ...rushRatingFixture('userUnranked'), user_id: USER_ID }
const UNRANKED: Profile = {
    rush: { rating: 0, rank: null, maps_counted: 0 },
    results: UNRANKED_USER,
    maps: { total: 0, rows: [] },
    history: [],
}

function summary(rush?: UserSummaryRush) {
    return {
        profile: { id: USER_ID, alias: 'Alpha', registered_at: '2024-01-01T00:00:00Z', flag: null, utbt_role: 0 },
        medals: { user_id: USER_ID, world_records: 2, champion_medals: 3, points: 5417, rank: 77 },
        counts: { total_caps: 12, verified_caps: 8, disallowed_caps: 1, unique_maps: 5, uncapped_maps: 2, wr_count: 2 },
        recentCaps: [],
        recentWrs: [],
        ...(rush && { rush }),
    }
}

function dailyRatings(count: number): RushHistoryDay[] {
    const first = Date.UTC(2028, 0, 15) - (count - 1) * DAY_MS
    return Array.from({ length: count }, (_, index) => ({
        day: new Date(first + index * DAY_MS).toISOString().slice(0, 10),
        rating: 18000 + Math.round(4000 * Math.sin(index / 90)) + (index % 9) * 40,
        rank: 1,
    }))
}

async function serveProfile(page: Page, profile: Profile = { rush: RATED }) {
    const { rush, results = { ...rushRatingFixture('user'), user_id: USER_ID }, maps = rushRatingFixture('userMaps') } = profile
    const history = profile.history ?? rushRatingFixture('userHistory').days
    const answers: Record<string, unknown> = {
        [`/v2/summary/user/${USER_ID}`]: summary(rush),
        [`/v2/summary/user/${USER_ID}/activity`]: { items: [] },
        [`/v2/summary/user/${USER_ID}/caps`]: { total: 0, items: [] },
        [`/v2/rush/users/${USER_ID}`]: results,
        [`/v2/rush/users/${USER_ID}/maps`]: maps,
        [`/v2/rush/users/${USER_ID}/history`]: history === FAILS ? FAILS : { days: history },
    }
    await page.route(/https:\/\/(api|gateway)\.utbt\.net\/.*/, async route => {
        const url = new URL(route.request().url())
        if (url.hostname === 'gateway.utbt.net') return route.fulfill({ json: [] })
        const path = url.pathname.replace(/\/$/, '')
        const data = answers[path] ?? (path.endsWith('/count') ? { count: 0 } : [])
        if (data === FAILS) return route.fulfill({ status: 500, json: { success: false, error: 'Server error' } })
        return route.fulfill({ json: { success: true, data } })
    })
}

async function openProfile(page: Page) {
    await page.goto(`/players/${USER_ID}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Alpha' })).toBeVisible()
}

function rushTab(page: Page): Locator {
    return page.getByRole('button', { name: 'Rush', exact: true })
}

async function openRushTab(page: Page) {
    await openProfile(page)
    await rushTab(page).click()
    await expect(page.getByRole('region', { name: 'Maps that count' })).toBeVisible()
}

function region(page: Page, name: string): Locator {
    return page.getByRole('region', { name })
}

function stat(section: Locator, label: string): Locator {
    return section.getByRole('term').filter({ hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::dd[1]')
}

function mapRows(page: Page): Locator {
    return region(page, 'Maps that count').locator('tbody tr')
}

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('utbt:analyticsConsent:v1', 'denied'))
})

test.describe('profile header', () => {
    test('shows the rush rank and rating, and no medal points', async ({ page }) => {
        await serveProfile(page)
        await openProfile(page)
        const main = page.getByRole('main')
        await expect(main.getByText('#1', { exact: true })).toBeVisible()
        await expect(main.getByText('23,011', { exact: true })).toBeVisible()
        await expect(main).toContainText('Rush rank')
        await expect(main).toContainText('Rush Rating')
        await expect(main).not.toContainText('Points')
        await expect(main).not.toContainText('5,417')
        await expect(main).not.toContainText('#77')
    })

    test('explains the rules in at most four lines', async ({ page, isMobile }) => {
        await serveProfile(page)
        await openProfile(page)
        const pill = page.getByRole('main').getByText('Rush Rating', { exact: true })
        if (isMobile) await pill.tap()
        else await pill.hover()
        await expect(page.getByText('How Rush Rating works')).toBeVisible()
        const lines = page.locator('div', { hasText: 'How Rush Rating works' }).last().locator('xpath=following-sibling::ul/li')
        const count = await lines.count()
        expect(count).toBeGreaterThan(0)
        expect(count).toBeLessThanOrEqual(4)
    })

    test('shows the rating alone for a player who is rated but not ranked', async ({ page }) => {
        await serveProfile(page, { rush: { ...RATED, rank: null } })
        await openProfile(page)
        await expect(page.getByRole('main')).toContainText('23,011')
        await expect(page.getByRole('main')).not.toContainText('Rush rank')
    })

    test('has no rush pill when the summary has no rush field', async ({ page }) => {
        await serveProfile(page, {})
        await openProfile(page)
        await expect(page.getByText('Joined')).toBeVisible()
        await expect(page.getByRole('main')).not.toContainText('Rush Rating')
        await expect(page.getByRole('main')).not.toContainText('Points')
    })
})

test.describe('Rush tab', () => {
    test('sits second and shows the month, the year and the trophies', async ({ page }) => {
        await serveProfile(page)
        await openRushTab(page)
        const labels = await page.getByRole('main').getByRole('button', { name: /^(All Caps|Rush|Disallowed|Personal Bests)/ }).allTextContents()
        expect(labels.map(label => label.replace(/\d+$/, ''))).toEqual(['All Caps', 'Rush', 'Disallowed', 'Personal Bests'])

        const month = region(page, 'This month')
        await expect(month).toContainText('January 2028')
        await expect(stat(month, 'Score')).toHaveText('2,816')
        await expect(stat(month, 'Rank')).toHaveText('#1')
        await expect(stat(month, 'Maps counted')).toHaveText('34')
        await expect(stat(month, 'Rating gained')).toHaveText('+403')
        const year = region(page, 'This year')
        await expect(stat(year, 'Score')).toHaveText('2,816')
        await expect(stat(year, 'Maps counted')).toHaveText('34')
        await expect(stat(year, 'Rating gained')).toHaveCount(0)

        await expect(region(page, 'Trophies').getByRole('listitem')).toHaveText([
            /Rusher of the Year2027.*21,875Score/,
            /Rusher of the MonthDecember 2027.*5,120Score/,
            /Rising Rusher of the MonthNovember 2027.*\+645Rating gained/,
        ])
    })

    test('is hidden for a player without a rating and without a trophy', async ({ page }) => {
        await serveProfile(page, UNRANKED)
        const results = page.waitForResponse(response => response.url().endsWith(`/v2/rush/users/${USER_ID}`))
        await openProfile(page)
        await results
        await expect(page.getByRole('button', { name: /^Personal Bests/ })).toBeVisible()
        await expect(rushTab(page)).toHaveCount(0)
        await expect(page.getByRole('main')).not.toContainText('Rush')
    })

    test('shows for a player with a trophy but no rating, without a header pill', async ({ page }) => {
        await serveProfile(page, { ...UNRANKED, results: { ...UNRANKED_USER, trophies: rushRatingFixture('user').trophies.slice(1, 2) } })
        await openRushTab(page)
        await expect(region(page, 'Trophies').getByRole('listitem')).toHaveCount(1)
        await expect(page.getByText('No rating history yet.')).toBeVisible()
        await expect(page.getByText('No maps count towards the rating yet.')).toBeVisible()
        await expect(stat(region(page, 'This month'), 'Rank')).toHaveText('—')
        await expect(page.getByText('Rush rank')).toHaveCount(0)
    })

    test('has no trophy card for a player who won nothing', async ({ page }) => {
        await serveProfile(page, { rush: RATED, results: { ...rushRatingFixture('user'), trophies: [] } })
        await openRushTab(page)
        await expect(stat(region(page, 'This month'), 'Score')).toHaveText('2,816')
        await expect(region(page, 'Trophies')).toHaveCount(0)
    })

    test('is hidden when the read that decides it fails', async ({ page }) => {
        await serveProfile(page, { ...UNRANKED, results: FAILS })
        const results = page.waitForResponse(response => response.url().endsWith(`/v2/rush/users/${USER_ID}`))
        await openProfile(page)
        await results
        await expect(page.getByRole('button', { name: /^All Caps/ })).toBeVisible()
        await expect(rushTab(page)).toHaveCount(0)
    })

    for (const { name, results } of [
        { name: 'finds no rating and no trophy', results: UNRANKED_USER },
        { name: 'fails to read the results', results: FAILS },
    ] as const) {
        test(`gives way to All Caps when the page comes back and ${name}`, async ({ page }) => {
            await serveProfile(page)
            await openRushTab(page)
            await region(page, 'Maps that count').getByRole('link', { name: 'TestUpperSkyline' }).click()
            await expect(page).toHaveURL(/\/maps\/CTF-BT-TestUpperSkyline$/)
            await serveProfile(page, { ...UNRANKED, results })
            await page.goBack()
            await expect(page.getByText('No caps yet.')).toBeVisible()
            await expect(region(page, 'Maps that count')).toHaveCount(0)
            await expect(rushTab(page)).toHaveCount(0)
        })
    }

    test('says so in each card whose read failed, and keeps the others', async ({ page }) => {
        await serveProfile(page, { rush: RATED, results: FAILS, history: FAILS })
        await openRushTab(page)
        await expect(page.getByText('Failed to load the rating history.')).toBeVisible()
        await expect(page.getByText('Failed to load the scores and trophies.')).toBeVisible()
        await expect(region(page, 'Maps that count')).toContainText('TestUpperSkyline')
    })

    test('says so when the maps fail', async ({ page }) => {
        await serveProfile(page, { rush: RATED, maps: FAILS })
        await openRushTab(page)
        await expect(page.getByText('Failed to load the maps that count.')).toBeVisible()
        await expect(page.getByText('No maps count')).toHaveCount(0)
        await expect(region(page, 'Trophies')).toBeVisible()
    })
})

test.describe('rating graph', () => {
    for (const theme of ['classic', 'light']) {
        for (const { name, count, drawsLine } of [
            { name: 'one day', count: 1, drawsLine: false },
            { name: '60 days', count: 60, drawsLine: true },
            { name: 'four years', count: 1461, drawsLine: true },
        ]) {
            test(`draws ${name} in the ${theme} theme`, async ({ page }) => {
                await page.addInitScript(id => localStorage.setItem('utbt:theme:v1', JSON.stringify({ id })), theme)
                await serveProfile(page, { rush: RATED, history: dailyRatings(count) })
                await openRushTab(page)
                const graph = region(page, 'Rush Rating over time')
                await graph.getByRole('button', { name: 'All', exact: true }).click()
                const newest = graph.locator('[data-rush-day="Jan 15, 2028"]')
                await expect(newest).toBeVisible()
                await expect(graph.locator('.recharts-xAxis-tick-labels text').first()).toBeVisible()

                const line = graph.locator('path.recharts-line-curve')
                if (drawsLine) {
                    const box = (await line.boundingBox())!
                    const plot = (await graph.locator('.recharts-cartesian-grid').boundingBox())!
                    expect(box.width).toBeGreaterThan(plot.width * 0.95)
                    expect(box.height).toBeGreaterThan(plot.height * 0.2)
                    expect((await line.getAttribute('d'))!.split('L').length).toBeLessThanOrEqual(400)
                }
                const [tick, text] = await graph.locator('.recharts-xAxis-tick-labels text').first().evaluate(element => [
                    getComputedStyle(element).fill,
                    getComputedStyle(document.querySelector('.text-muted-foreground')!).color,
                ])
                expect(tick).toBe(text)
            })
        }
    }

    test('switches between 3 months, 1 year and everything', async ({ page }) => {
        await serveProfile(page, { rush: RATED, history: dailyRatings(1461) })
        await openRushTab(page)
        const graph = region(page, 'Rush Rating over time')
        const from = async (label: string, first: string) => {
            const button = graph.getByRole('button', { name: label, exact: true })
            await button.click()
            await expect(button).toHaveAttribute('aria-pressed', 'true')
            await expect(graph.getByRole('figure')).toHaveAttribute('aria-label', new RegExp(` on ${first} to .* on Jan 15, 2028$`))
        }
        await expect(graph.getByRole('button', { name: '1 year' })).toHaveAttribute('aria-pressed', 'true')
        await from('3 months', 'Oct 15, 2027')
        await from('1 year', 'Jan 15, 2027')
        await from('All', 'Jan 16, 2024')
    })
})

test.describe('maps that count on a desktop', () => {
    test.use({ viewport: { width: 1920, height: 1080 } })

    test.beforeEach(async ({ page, isMobile }) => {
        test.skip(isMobile)
        await serveProfile(page)
        await openRushTab(page)
        await expect(mapRows(page)).toHaveCount(25)
    })

    test('shows both values only when they differ', async ({ page }) => {
        const search = page.getByRole('textbox', { name: 'Search map' })
        const { rows } = rushRatingFixture('userMaps')
        const decayed = rows.find(row => row.place_points === 100 && row.current_points === 25)!
        await search.fill(decayed.map.replace('CTF-BT-', ''))
        await expect(mapRows(page).first().getByRole('cell').last()).toHaveText('100, now 25')

        const fresh = rows.find(row => row.place_points === row.current_points)!
        await search.fill(fresh.map.replace('CTF-BT-', ''))
        await expect(mapRows(page).first().getByRole('cell').last()).toHaveText(/^\d+$/)
    })

    test('starts with the most points and sorts by every column', async ({ page }) => {
        const table = page.getByRole('table')
        const header = (name: string) => table.getByRole('columnheader', { name, exact: true })
        await expect(table.getByRole('columnheader')).toHaveText(['Map', 'Place', 'Time', 'Age', 'Points'])
        await expect(header('Points')).toHaveAttribute('aria-sort', 'descending')
        await expect(mapRows(page).first()).toContainText('TestUpperSkyline')

        for (const name of ['Map', 'Place', 'Time', 'Age', 'Points']) {
            await header(name).getByRole('button').click()
            await expect(header(name)).toHaveAttribute('aria-sort', name === 'Points' ? 'descending' : 'ascending')
            const first = await mapRows(page).first().textContent()
            await header(name).getByRole('button').click()
            await expect(header(name)).toHaveAttribute('aria-sort', name === 'Points' ? 'ascending' : 'descending')
            await expect(mapRows(page).first()).not.toHaveText(first!)
        }
    })

    test('pages by 25 and filters by map name', async ({ page }) => {
        await expect(page.getByText('Showing 1–25 of 250')).toBeVisible()
        await page.getByRole('button', { name: 'Next ›' }).click()
        await expect(page.getByText('Showing 26–50 of 250')).toBeVisible()
        await page.getByRole('textbox', { name: 'Search map' }).fill('upperskyline')
        await expect(mapRows(page)).toHaveCount(1)
        await expect(page.getByText('Showing 1–1 of 1')).toBeVisible()
        await page.getByRole('textbox', { name: 'Search map' }).fill('no such map')
        await expect(page.getByText('No maps match that search.')).toBeVisible()
    })

    test('links the time to the cap', async ({ page }) => {
        const [first] = rushRatingFixture('userMaps').rows
        await expect(mapRows(page).first().getByRole('link', { name: '02:58.986' })).toHaveAttribute('href', `/caps/${first.cap_id}`)
    })
})

test.describe('at 1280 px', () => {
    test.use({ viewport: { width: 1280, height: 800 } })

    test('the maps table keeps every column', async ({ page, isMobile }) => {
        test.skip(isMobile)
        await serveProfile(page)
        await openRushTab(page)
        await expect(page.getByRole('table').getByRole('columnheader')).toHaveText(['Map', 'Place', 'Time', 'Age', 'Points'])
    })
})

test.describe('on a 360 px phone', () => {
    test.use({ viewport: { width: 360, height: 780 } })

    test('the tab fits, and a card reads both values without a tap', async ({ page, isMobile }) => {
        test.skip(!isMobile)
        await serveProfile(page)
        await openRushTab(page)
        const list = page.getByRole('list', { name: 'Maps that count' })
        await expect(list.getByRole('listitem')).toHaveCount(25)
        await expect(page.getByRole('table')).toHaveCount(0)
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1)
        for (const name of ['Rush Rating over time', 'This month', 'This year', 'Trophies', 'Maps that count']) {
            const box = (await region(page, name).boundingBox())!
            expect(box.x + box.width).toBeLessThanOrEqual(360)
        }

        const cards = list.getByRole('listitem')
        await expect(cards.first()).toContainText('1 of 161 · 3 days')
        await expect(cards.first()).toContainText('167, now 166')
        await expect(cards.first().getByRole('button', { name: 'Details' })).toHaveCount(0)
        await page.getByLabel('Sort by').selectOption({ label: 'Time' })
        await expect(page.getByRole('button', { name: 'Ascending' })).toBeVisible()
        await expect(cards.first()).not.toContainText('TestUpperSkyline')
    })
})
