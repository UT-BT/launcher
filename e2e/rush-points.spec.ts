import { expect, test, type Page } from '@playwright/test'
import { CAP_TYPE_UTBT_CERTIFIED } from '../app/utils/capTypes'
import { rushRatingFixture } from '../app/utils/fixtures/rushRatingFixtures'
import { runCompareFixture } from '../app/utils/fixtures/runCompareFixtures'
import type { CapDetail, CapDetailRush, LeaderboardEntry, MapMetadata } from '../app/utils/api'
import { horizontalOverflow } from './layout'
import { ALPHA, mockTeamRuns, TEAM_MAP } from './teamRuns'

const CASUAL = 0
const MAP = rushRatingFixture('mapPoints').map
const CAP = runCompareFixture('capDetailCandidates')
const LAPTOP = { width: 1280, height: 800 }
const NARROW_COLUMN = { width: 1024, height: 768 }
const PLAYER_FLOOR_PX = 12 * 16
const TIME_WIDTH_PX = 8 * 16

const [ALPHA_VERIFIED, ALPHA_PENDING, BRAVO_VERIFIED, BRAVO_CASUAL, CHARLIE_PENDING, DELTA_CASUAL] = [
    entry('101', 'Alpha', 30, CAP_TYPE_UTBT_CERTIFIED, true),
    entry('101', 'Alpha', 29, CAP_TYPE_UTBT_CERTIFIED, false),
    entry('102', 'Bravo', 31, CAP_TYPE_UTBT_CERTIFIED, true),
    entry('102', 'Bravo', 27, CASUAL, false),
    entry('103', 'Charlie', 32, CAP_TYPE_UTBT_CERTIFIED, false),
    entry('900', 'Delta', 28, CASUAL, true),
]
const LEADERBOARD = [ALPHA_VERIFIED, ALPHA_PENDING, BRAVO_VERIFIED, BRAVO_CASUAL, CHARLIE_PENDING, DELTA_CASUAL]

function entry(user: string, alias: string, seconds: number, capType: number, verified: boolean): LeaderboardEntry {
    return {
        id: `b0b0b0b0-0000-4000-8000-0000000000${seconds}`, map: MAP, user, alias, cap_time_seconds: seconds,
        added: '2027-01-05T00:00:00Z', cap_type: capType, verified, team: 0, active_title: null, disallowed: false,
    }
}

function metadata(overrides: Partial<MapMetadata> = {}): MapMetadata {
    return {
        name: MAP, added: '2026-01-01T00:00:00Z', difficulty: 3, active: true, tags: '', author: 'Mapper',
        required_players: 1, preceded_by: null, superseded_by: null, ...overrides,
    }
}

interface Served {
    map?: MapMetadata
    points?: 'served' | 'failing' | 'pending'
    capRush?: CapDetailRush | null
}

async function serveApi(page: Page, { map = metadata(), points = 'served', capRush }: Served = {}) {
    const pointsRequests: string[] = []
    await page.addInitScript(() => { localStorage.setItem('utbt:analyticsConsent:v1', 'denied') })
    await page.route(/https:\/\/cdn\.discordapp\.com\/.*/, route => route.fulfill({ status: 404, body: '' }))
    await page.route(/https:\/\/(api|gateway)\.utbt\.net\/.*/, route => {
        const url = new URL(route.request().url())
        const path = decodeURIComponent(url.pathname).replace(/\/$/, '')
        const reply = (data: unknown) => route.fulfill({ json: { success: true, data } })
        if (url.hostname === 'gateway.utbt.net') return route.fulfill({ json: [] })
        if (path === `/maps/${map.name}`) return reply(map)
        if (path === `/caps/leaderboard/map/${map.name}`) return reply(LEADERBOARD)
        if (path === `/caps/${CAP.cap.id}/detail`) return reply({ ...CAP, rush: capRush } satisfies CapDetail)
        if (path.startsWith('/v2/rush/maps/')) {
            pointsRequests.push(path)
            if (points === 'pending') return
            if (points === 'failing') return route.fulfill({ status: 500, json: { success: false, error: 'Unavailable' } })
            return reply(rushRatingFixture('mapPoints'))
        }
        return reply(path.endsWith('/count') ? { count: 0 } : [])
    })
    return pointsRequests
}

const main = (page: Page) => page.getByRole('main')
const table = (page: Page) => main(page).getByRole('table')
const header = (page: Page, name: string) => table(page).getByRole('columnheader', { name, exact: true })
const cards = (page: Page) => main(page).getByRole('list', { name: 'Map leaderboard' }).getByRole('listitem')

async function openTab(page: Page, name: 'Verified' | 'Certified' | 'All') {
    await main(page).getByRole('button', { name, exact: true }).click()
}

async function openMap(page: Page, served?: Served) {
    const requests = await serveApi(page, served)
    await page.goto(`/maps/${served?.map?.name ?? MAP}`)
    await expect(table(page).or(cards(page).first())).toBeVisible({ timeout: 15_000 })
    await expect(main(page).getByText('Alpha').first()).toBeVisible()
    return requests
}

async function pointsByRow(page: Page): Promise<string[]> {
    await expect(header(page, 'Points')).toBeVisible()
    return table(page).evaluate(element => {
        const column = [...element.querySelectorAll('thead th')].findIndex(cell => cell.textContent === 'Points')
        return [...element.querySelectorAll('tbody tr')].map(row => {
            const alias = /Alpha|Bravo|Charlie|Delta/.exec(row.textContent ?? '')?.[0]
            return `${alias} ${row.children[column].textContent}`
        })
    })
}

test.describe('points on the map leaderboard table', () => {
    test.use({ viewport: LAPTOP })

    test.beforeEach(({ isMobile }) => {
        test.skip(isMobile, 'the table is the desktop layout')
    })

    test('a player shows the same points on every tab and every row', async ({ page }) => {
        const requests = await openMap(page)

        expect(await pointsByRow(page)).toEqual(['Delta —', 'Alpha 100', 'Bravo 63'])
        await openTab(page, 'Certified')
        expect(await pointsByRow(page)).toEqual(['Alpha 100', 'Alpha 100', 'Bravo 63', 'Charlie 50'])
        await openTab(page, 'All')
        expect(await pointsByRow(page)).toEqual(['Bravo 63', 'Delta —', 'Alpha 100', 'Alpha 100', 'Bravo 63', 'Charlie 50'])
        expect(new Set(requests)).toEqual(new Set([`/v2/rush/maps/${MAP}`]))
    })

    test('the column sorts, highest first, with missing points last both ways', async ({ page }) => {
        await openMap(page)
        await openTab(page, 'All')

        await header(page, 'Points').getByRole('button').click()
        await expect(header(page, 'Points')).toHaveAttribute('aria-sort', 'descending')
        expect(await pointsByRow(page)).toEqual(['Alpha 100', 'Alpha 100', 'Bravo 63', 'Bravo 63', 'Charlie 50', 'Delta —'])

        await header(page, 'Points').getByRole('button').click()
        await expect(header(page, 'Points')).toHaveAttribute('aria-sort', 'ascending')
        expect(await pointsByRow(page)).toEqual(['Charlie 50', 'Bravo 63', 'Bravo 63', 'Alpha 100', 'Alpha 100', 'Delta —'])
    })

    for (const [name, served] of [
        ['an inactive map', { map: metadata({ active: false }) }],
        ['a failed read', { points: 'failing' }],
        ['a read that never answers', { points: 'pending' }],
    ] as const) {
        test(`${name} shows the leaderboard without the column`, async ({ page }) => {
            const requests = await openMap(page, served)

            await expect(table(page).locator('tbody tr')).toHaveCount(3)
            await expect(header(page, 'Time')).toBeVisible()
            if ('points' in served) await expect.poll(() => requests.length).toBeGreaterThan(0)
            else expect(requests).toEqual([])
            await page.waitForLoadState('load')
            await expect(header(page, 'Points')).toHaveCount(0)
        })
    }

    test('a team map shows its leaderboard without the column', async ({ page }) => {
        await page.setViewportSize({ width: 1920, height: 1080 })
        const requests = await serveApi(page, { map: metadata({ name: TEAM_MAP, required_players: 2 }) })
        await mockTeamRuns(page, [ALPHA])
        await page.goto(`/maps/${TEAM_MAP}`)

        await expect(table(page).getByText('Alpha One').first()).toBeVisible({ timeout: 15_000 })
        await expect(header(page, 'Points')).toHaveCount(0)
        expect(requests).toEqual([])
    })

    test('a sort by points survives Back, and falls back to the rank order when the points are gone', async ({ page }) => {
        const openAndReturn = async () => {
            await table(page).locator('a[href^="/caps/"]').first().click()
            await expect.poll(() => new URL(page.url()).pathname).toMatch(/^\/caps\//)
            await page.goBack()
            await expect(table(page).locator('tbody tr')).toHaveCount(3)
        }
        await openMap(page)
        await header(page, 'Points').getByRole('button').click()
        await expect(header(page, 'Points')).toHaveAttribute('aria-sort', 'descending')

        await openAndReturn()
        await expect(header(page, 'Points')).toHaveAttribute('aria-sort', 'descending')
        expect(await pointsByRow(page)).toEqual(['Alpha 100', 'Bravo 63', 'Delta —'])

        await page.route(/\/v2\/rush\/maps\//, route => route.fulfill({ status: 500, json: { success: false, error: 'Unavailable' } }))
        await openAndReturn()
        await expect(header(page, '#')).toHaveAttribute('aria-sort', 'ascending')
        await expect(header(page, 'Points')).toHaveCount(0)
        await expect(table(page).locator('tbody tr').first()).toContainText('Delta')

        await header(page, '#').getByRole('button').click()
        await expect(header(page, '#')).toHaveAttribute('aria-sort', 'descending')
        await expect(table(page).locator('tbody tr').first()).toContainText('Bravo')
    })

    test('the column gives way before time and player when the leaderboard is narrow', async ({ page }) => {
        await page.setViewportSize(NARROW_COLUMN)
        await openMap(page)

        await expect(header(page, 'Points')).toHaveCount(0)
        await expect(header(page, 'Time')).toBeVisible()
        await expect(header(page, 'Player')).toBeVisible()
    })
})

test.describe('points on the map leaderboard cards', () => {
    test.use({ viewport: { width: 360, height: 780 } })

    test('the card panel lists the points and the cards sort by them', async ({ page }) => {
        await openMap(page)
        await openTab(page, 'All')
        await main(page).getByRole('combobox', { name: 'Sort by' }).selectOption('points')

        await expect(cards(page)).toHaveCount(LEADERBOARD.length)
        await expect(cards(page).first()).toContainText('Alpha')
        await expect(cards(page).last()).toContainText('Delta')
        for (const [card, points] of [[cards(page).first(), '100'], [cards(page).last(), '—']] as const) {
            await expect(card.getByText('Points', { exact: true })).toHaveCount(0)
            await card.getByRole('button', { name: 'Details' }).click()
            await expect(card.getByRole('term').first()).toHaveText('Points')
            await expect(card.getByRole('definition').first()).toHaveText(points)
        }
    })

    test('without points the cards offer neither the field nor the sort', async ({ page }) => {
        await openMap(page, { map: metadata({ active: false }) })

        await expect(main(page).getByRole('combobox', { name: 'Sort by' }).getByRole('option')).toHaveText(['Rank', 'Player', 'Time', 'Date'])
        await cards(page).first().getByRole('button', { name: 'Details' }).click()
        await expect(cards(page).first().getByRole('term').first()).toHaveText('Team')
    })
})

for (const width of [360, 768, 1280, 1920]) {
    test(`time and player keep their space at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await openMap(page)
        const time = main(page).locator(`a[href="/caps/${ALPHA_VERIFIED.id}"]`)
        const alias = main(page).getByText('Alpha', { exact: true }).first()
        await expect(time).toBeVisible()
        await expect(alias).toBeVisible()

        if (await table(page).count() > 0) {
            await expect(header(page, 'Points')).toBeVisible()
            expect((await header(page, 'Time').boundingBox())!.width).toBeGreaterThanOrEqual(TIME_WIDTH_PX)
            expect((await header(page, 'Player').boundingBox())!.width).toBeGreaterThanOrEqual(PLAYER_FLOOR_PX)
        }
        for (const text of [time, alias]) {
            const box = (await text.boundingBox())!
            expect(box.x).toBeGreaterThanOrEqual(0)
            expect(box.x + box.width).toBeLessThanOrEqual(width)
            expect(await text.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0)
        }
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
    })
}

test.describe('points in the Rank card of a cap', () => {
    async function openCap(page: Page, capRush?: CapDetailRush | null) {
        await serveApi(page, { capRush })
        await page.goto(`/caps/${CAP.cap.id}`)
        await expect(main(page).getByText(`of ${CAP.total_on_map}`, { exact: true }).first()).toBeVisible({ timeout: 15_000 })
    }

    test('a counting time shows its points and its place among certified rushers', async ({ page }) => {
        await openCap(page, { place: 2, players: 20, place_points: 63.1 })

        await expect(main(page).getByText('63 points, 2nd of 20 certified rushers', { exact: true })).toBeVisible()
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
    })

    for (const [name, capRush] of [['another time', null], ['a missing field', undefined]] as const) {
        test(`${name} shows no line`, async ({ page }) => {
            await openCap(page, capRush)

            await expect(main(page).getByText(/certified rusher/)).toHaveCount(0)
        })
    }
})
