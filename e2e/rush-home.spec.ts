import { expect, test, type Locator, type Page } from '@playwright/test'
import { pathToNav, viewToPath } from '../app/components/navigation/routes'
import { rushRatingFixture } from '../app/utils/fixtures/rushRatingFixtures'
import type { RushWinners } from '../app/utils/api'
import { horizontalOverflow } from './layout'
import { mockApi } from './sidebarRail'

const AUTH_KEY = 'utbt:webAuth:v1'

interface HomeOptions {
    winners?: RushWinners | null
    rush?: Record<string, unknown>
    signedIn?: boolean
    hold?: Promise<void>
}

async function openHome(page: Page, { winners = rushRatingFixture('winnersEmpty'), rush = {}, signedIn = true, hold }: HomeOptions = {}) {
    const requests: string[] = []
    await page.addInitScript(({ key, session }) => {
        localStorage.setItem('utbt:analyticsConsent:v1', 'denied')
        if (!session) return
        localStorage.setItem(key, JSON.stringify({
            discordId: '100',
            username: 'tester',
            avatar: '',
            accessToken: 'token',
            refreshToken: 'refresh-token',
            expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
        }))
    }, { key: AUTH_KEY, session: signedIn })
    await mockApi(page)
    await page.route(/https:\/\/api\.utbt\.net\/.*/, async route => {
        const path = new URL(route.request().url()).pathname.replace(/\/$/, '')
        const ok = (data: unknown) => route.fulfill({ json: { success: true, data } }).catch(() => undefined)
        requests.push(path)

        if (path === '/users/me') return ok({ id: '100', alias: 'Tester', utbt_role: 0 })
        if (path === '/launcher/activity/latest') return route.fulfill({ status: 404, json: { success: false } })
        if (path === '/v2/summary/user/100') {
            return ok({ medals: { rank: 7, points: 2969, world_records: 3 }, counts: { certified_caps: 12 }, ...rush })
        }
        if (path === '/v2/rush/winners') {
            await hold
            return winners ? ok(winners) : route.fulfill({ status: 500, json: { success: false, error: 'broken' } })
        }
        if (path === '/v2/rush/periods/2027-01') return ok(rushRatingFixture('periodMonthProvisional'))
        return route.fallback()
    })
    await page.goto('/')
    return requests
}

function titlesCard(page: Page): Locator {
    return page.locator('section', { has: page.getByRole('heading', { name: 'Rush', exact: true, level: 2 }) })
}

function tile(page: Page, group: 'Rush' | 'Cap It All' | 'Activity', label: string): Locator {
    return page.getByRole('region', { name: group, exact: true }).locator('dl', { has: page.getByText(label, { exact: true }) }).locator('dd')
}

async function sectionPositions(page: Page) {
    return page.getByRole('main').getByRole('heading', { level: 2 }).evaluateAll(headings =>
        Object.fromEntries(headings.map(heading => {
            const box = heading.getBoundingClientRect()
            return [heading.textContent, [box.x, box.y, box.width]]
        })))
}

test.describe('Home progress tiles', () => {
    test('show the Rush rank and rating, and no points', async ({ page }) => {
        await openHome(page, { rush: { rush: { rating: 19324.3, rank: 12, maps_counted: 250 } } })

        await expect(tile(page, 'Rush', 'Rank')).toHaveText('#12')
        await expect(tile(page, 'Rush', 'Rating')).toHaveText('19,324')
        await expect(page.getByRole('main').getByText(/\bpoints\b/i)).toHaveCount(0)
    })

    test('show Unranked and a dash for a player without a rating', async ({ page }) => {
        await openHome(page, { rush: { rush: { rating: 0, rank: null, maps_counted: 0 } } })

        await expect(tile(page, 'Rush', 'Rank')).toHaveText('Unranked')
        await expect(tile(page, 'Rush', 'Rating')).toHaveText('—')
    })

    test('stay up without the rush field and never fall back to the old rank', async ({ page }) => {
        await openHome(page)

        await expect(tile(page, 'Rush', 'Rank')).toHaveText('—')
        await expect(tile(page, 'Rush', 'Rating')).toHaveText('—')
        await expect(tile(page, 'Rush', 'World Records')).toHaveText('3')
    })
})

test.describe('Home Rush card', () => {
    test.use({ timezoneId: 'America/New_York' })

    for (const signedIn of [true, false]) {
        test(`shows the title holders and the newest yearly winner ${signedIn ? 'signed in' : 'signed out'}`, async ({ page }) => {
            const requests = await openHome(page, { winners: rushRatingFixture('winners'), signedIn })

            const titles = titlesCard(page).getByRole('list', { name: 'Rush titles' }).getByRole('listitem')
            await expect(titles).toHaveCount(3)
            await expect(titles.nth(0)).toContainText(/Rusher of the Month.*December 2027.*Alpha.*1,987.*Rating/)
            await expect(titles.nth(1)).toContainText(/Rising Rusher of the Month.*December 2027.*Bravo.*\+932.*Rating gained/)
            await expect(titles.nth(2)).toContainText(/Rusher of the Year.*2027.*Alpha.*21,875.*Rating/)
            await expect(titlesCard(page).getByText('Provisional')).toHaveCount(0)
            await expect(titlesCard(page).getByText(/awarded on/)).toHaveCount(0)
            expect(requests.filter(path => path.startsWith('/v2/rush/periods'))).toEqual([])

            const { view, params } = pathToNav('/rush-rating', '?tab=winners')
            await expect(titlesCard(page).getByRole('link', { name: 'Past Winners' })).toHaveAttribute('href', viewToPath(view, params))
        })
    }

    test('marks provisional winners and shows the award in the viewer time zone', async ({ page }) => {
        await openHome(page, { winners: rushRatingFixture('winnersProvisional') })

        const titles = titlesCard(page).getByRole('listitem')
        await expect(titles).toHaveCount(2)
        await expect(titles.nth(0)).toContainText(/Rusher of the Month.*January 2027.*Provisional.*Alpha.*1,926/)
        await expect(titles.nth(1)).toContainText(/Rising Rusher of the Month.*January 2027.*Provisional.*Bravo.*\+812/)
        await expect(titlesCard(page).getByText(/^The titles are awarded on Mon, Feb 1.*7:00\sPM EST\.$/)).toBeVisible()
    })

    for (const [name, winners] of [['before the first award', rushRatingFixture('winnersEmpty')], ['when the winners cannot be read', null]] as const) {
        test(`is not shown ${name}`, async ({ page }) => {
            const answered = page.waitForResponse(response => response.url().includes('/v2/rush/winners'))
            await openHome(page, { winners })
            await (await answered).finished()

            await expect(page.getByRole('heading', { name: 'Latest World Records' })).toBeVisible()
            await expect(page.getByText(/Rusher/)).toHaveCount(0)
            await expect(page.getByRole('main').getByText(/2026/)).toHaveCount(0)
        })
    }

    test('arrives after the page without moving anything already on screen', async ({ page }) => {
        let release = () => {}
        const hold = new Promise<void>(resolve => { release = resolve })
        await openHome(page, { winners: rushRatingFixture('winners'), hold })
        await expect(page.getByRole('heading', { name: 'Your Latest Caps' })).toBeVisible()
        await expect(page.getByRole('main').locator('.animate-pulse')).toHaveCount(0)
        await expect(titlesCard(page)).toHaveCount(0)
        const before = await sectionPositions(page)

        release()
        await expect(titlesCard(page)).toBeVisible()
        expect(await sectionPositions(page)).toMatchObject(before)
    })

    test('gives the Past Winners link a full tap target on touch', async ({ page, hasTouch }) => {
        test.skip(!hasTouch, 'touch only')
        await openHome(page, { winners: rushRatingFixture('winners') })

        const box = await titlesCard(page).getByRole('link', { name: 'Past Winners' }).boundingBox()
        expect(box?.height).toBeGreaterThanOrEqual(44)
    })

    test('fits a 360 px phone', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 740 })
        await openHome(page, { winners: rushRatingFixture('winnersProvisional') })
        await titlesCard(page).scrollIntoViewIfNeeded()

        const title = titlesCard(page).getByRole('heading', { level: 2 }).getByText('Rush', { exact: true })
        for (const item of [title, ...await titlesCard(page).getByRole('listitem').all()]) {
            expect(await item.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0)
        }
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
        await titlesCard(page).screenshot({ path: test.info().outputPath('card-360.png') })
    })
})
