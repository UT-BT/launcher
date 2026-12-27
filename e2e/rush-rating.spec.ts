import { expect, test, type Page } from '@playwright/test'
import type { RushRatings } from '../app/utils/api'
import { rushRatingFixture } from '../app/utils/fixtures/rushRatingFixtures'
import { ROLE } from '../app/utils/roles'
import { horizontalOverflow } from './layout'
import { fixtureSetNamed } from './mobile/fixtures'
import { dataFrom } from './mobile/fixtures/data'
import { serveFixtureSet } from './mobile/fixtures/router'
import { sessionRoutes, signedInStorage } from './mobile/fixtures/synthetic/session'
import { ok, type FixtureReply } from './mobile/fixtures/types'

const RATINGS_PATH = '/v2/rush/ratings'
const RATINGS_URL = /https:\/\/api\.utbt\.net\/v2\/rush\/ratings/
const SERVED = dataFrom(fixtureSetNamed('rush-rating')!)

const TABS = [
    ['Overall', '/rush-rating'],
    ['This Month', '/rush-rating?tab=month'],
    ['This Year', '/rush-rating?tab=year'],
    ['Past Winners', '/rush-rating?tab=winners'],
] as const

function served(query: string): RushRatings {
    return SERVED.api(RATINGS_PATH, query) as RushRatings
}

const OWN_ROW = served('limit=1&offset=136').rows[0]
const VIEWER = { id: OWN_ROW.user_id, alias: OWN_ROW.alias!, flag: 'de' }

type RatingsReply = (url: URL) => FixtureReply | Promise<FixtureReply>

const signedInReply = (url: URL) => ok({ ...served(url.search.slice(1)), me: OWN_ROW })

async function answerRatings(page: Page, reply: RatingsReply) {
    await page.route(RATINGS_URL, async route => {
        const { status = 200, json } = await reply(new URL(route.request().url()))
        await route.fulfill({ status, json }).catch(() => undefined)
    })
}

async function open(page: Page, path = '/rush-rating', reply?: RatingsReply) {
    await page.addInitScript(() => localStorage.setItem('utbt:analyticsConsent:v1', 'denied'))
    await serveFixtureSet(page, 'rush-rating')
    if (reply) await answerRatings(page, reply)
    await page.goto(path)
}

async function openSignedIn(page: Page, reply: RatingsReply = signedInReply) {
    await page.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
    }, { 'utbt:analyticsConsent:v1': 'denied', ...signedInStorage(VIEWER) })
    await serveFixtureSet(page, 'rush-rating')
    for (const { path, reply } of sessionRoutes(ROLE.USER, VIEWER)) {
        await page.route(url => url.hostname === 'api.utbt.net' && url.pathname.replace(/\/$/, '') === path,
            route => route.fulfill({ json: (reply as FixtureReply).json }))
    }
    await answerRatings(page, reply)
    await page.goto('/rush-rating')
}

function main(page: Page) {
    return page.getByRole('main')
}

function player(page: Page, alias: string) {
    return main(page).getByText(alias, { exact: true })
}

function tab(page: Page, name: string) {
    return main(page).getByRole('navigation', { name: 'Rush Rating tabs' }).getByRole('link', { name, exact: true })
}

function search(page: Page) {
    return main(page).getByRole('textbox', { name: 'Search for a rusher' })
}

function address(page: Page) {
    const { pathname, search: query } = new URL(page.url())
    return pathname + query
}

async function expectTab(page: Page, [name, path]: readonly [string, string]) {
    await expect(tab(page, name)).toHaveAttribute('aria-current', 'page')
    await expect(main(page).locator('[aria-current="page"]')).toHaveCount(1)
    expect(address(page)).toBe(path)
}

test.describe('Rush Rating page', () => {
    test('opens from the sidebar, first under Leaderboards', async ({ page, isMobile }) => {
        await open(page, '/news')
        if (isMobile) await page.getByRole('button', { name: 'Open navigation' }).click()
        await page.getByRole('navigation').getByRole('link', { name: 'Rush Rating' }).click()
        await expect(main(page).getByRole('heading', { name: 'Rush Rating', level: 1 })).toBeVisible()
        await expectTab(page, TABS[0])
        await expect(page).toHaveTitle('Rush Rating — UTBT.net')
    })

    test('every tab has its own address, and Back and Forward move between them', async ({ page }) => {
        await open(page)
        for (const entry of TABS.slice(1)) {
            await tab(page, entry[0]).click()
            await expectTab(page, entry)
        }
        for (const entry of TABS.slice(0, 3).reverse()) {
            await page.goBack()
            await expectTab(page, entry)
        }
        await expect(player(page, 'Alpha')).toBeVisible()
        await page.goForward()
        await expectTab(page, TABS[1])
    })

    test('a pasted address opens its tab, and an unknown tab opens the overall ranking', async ({ page }) => {
        await open(page, '/rush-rating?tab=winners')
        await expectTab(page, TABS[3])
        await expect(main(page).getByRole('status', { name: 'Loading past winners' })).toBeVisible()
        await page.goto('/rush-rating?tab=nonsense')
        await expect(tab(page, 'Overall')).toHaveAttribute('aria-current', 'page')
        await expect(player(page, 'Alpha')).toBeVisible()
    })
})

test.describe('Overall ranking', () => {
    test('shows rank, player, rating and maps, with the rules and the last update on the page', async ({ page }) => {
        await open(page)
        await expect(player(page, 'Alpha')).toBeVisible()
        await expect(main(page)).toContainText(/#1\s*Alpha\s*19,324\s*250 \/ 250/)
        await expect(main(page)).toContainText('Updated 1h ago')
        await expect(main(page).getByText(/contested maps pay more\. Points halve every year\. Only your best 250 maps count\./)).toBeVisible()
    })

    test('asks the server for each page and each search', async ({ page }) => {
        await open(page)
        await expect(player(page, 'Alpha')).toBeVisible()
        await expect(main(page)).toContainText('of 812')

        await main(page).getByRole('button', { name: 'Next ›' }).filter({ visible: true }).click()
        await expect(main(page).getByText('#11', { exact: true })).toBeVisible()
        await expect(player(page, 'Alpha')).toHaveCount(0)

        await search(page).fill('bravo')
        await expect(player(page, 'Bravo')).toBeVisible()
        await expect(main(page).getByText('#2', { exact: true })).toBeVisible()
        await expect(player(page, 'Alpha')).toHaveCount(0)

        await tab(page, 'This Month').click()
        await expectTab(page, TABS[1])
        await page.goBack()
        await expect(search(page)).toHaveValue('bravo')
        await expect(player(page, 'Bravo')).toBeVisible()

        await main(page).getByRole('button', { name: 'Clear search' }).click()
        await expect(player(page, 'Alpha')).toBeVisible()
    })

    test('keeps the own row in view while it is off the page, and links it to the profile', async ({ page }) => {
        await openSignedIn(page)
        const own = main(page).getByRole('region', { name: 'Your place' })
        await expect(own).toContainText(new RegExp(`#137\\s*${VIEWER.alias}\\s*You`))

        await main(page).getByRole('button', { name: 'Next ›' }).filter({ visible: true }).click()
        await expect(main(page).getByText('#11', { exact: true })).toBeVisible()
        await expect(own).toBeVisible()

        await search(page).fill('no such player')
        await expect(main(page)).toContainText('No rushers match your search.')
        await expect(own).toBeVisible()

        await search(page).fill(VIEWER.alias)
        await expect(main(page).getByText('#137', { exact: true })).toBeVisible()
        await expect(own).toHaveCount(0)

        await main(page).getByRole('button', { name: 'Clear search' }).click()
        await own.getByRole('link').click()
        await expect.poll(() => address(page)).toBe(`/players/${VIEWER.id}`)
    })

    test('keeps the own row while a search loads and when it fails', async ({ page }) => {
        let fail = () => {}
        const held = new Promise<void>(resolve => { fail = resolve })
        await openSignedIn(page, async url => {
            if (!url.searchParams.get('search')) return signedInReply(url)
            await held
            return { status: 500, json: { success: false, error: 'down' } }
        })
        const own = main(page).getByRole('region', { name: 'Your place' })
        await expect(own).toBeVisible()

        await search(page).fill('bravo')
        await expect(player(page, 'Alpha')).toHaveCount(0)
        await expect(main(page).locator('[aria-busy="true"]')).toBeVisible()
        await expect(own).toBeVisible()

        fail()
        await expect(main(page).getByRole('alert')).toContainText('The ranking could not be loaded.')
        await expect(own).toBeVisible()
    })

    test('shows no own row signed out', async ({ page }) => {
        await open(page)
        await expect(player(page, 'Alpha')).toBeVisible()
        await expect(main(page).getByRole('region', { name: 'Your place' })).toHaveCount(0)
    })
})

test.describe('Overall ranking states', () => {
    test('loading, then the rows', async ({ page }) => {
        let release = () => {}
        const held = new Promise<void>(resolve => { release = resolve })
        await open(page, '/rush-rating', async url => {
            await held
            return ok(served(url.search.slice(1)))
        })
        const busy = main(page).locator('[aria-busy="true"]')
        await expect(busy).toBeVisible()
        await expect(main(page)).not.toContainText('No ranked rushers yet.')
        release()
        await expect(player(page, 'Alpha')).toBeVisible()
        await expect(busy).toHaveCount(0)
    })

    test('before the first run', async ({ page }) => {
        await open(page, '/rush-rating', () => ok(rushRatingFixture('ratingsEmpty')))
        await expect(main(page)).toContainText('The first ranking is not ready yet. Check back soon.')
        await expect(main(page)).not.toContainText('Updated')
    })

    test('empty', async ({ page }) => {
        await open(page, '/rush-rating', () => ok({ ...rushRatingFixture('ratings'), total: 0, rows: [] }))
        await expect(main(page)).toContainText('No ranked rushers yet.')
    })

    test('an error offers another try, which loads the ranking', async ({ page }) => {
        let failing = true
        await open(page, '/rush-rating', url => failing ? { status: 500, json: { success: false, error: 'down' } } : ok(served(url.search.slice(1))))
        const alert = main(page).getByRole('alert')
        await expect(alert).toContainText('The ranking could not be loaded.')
        failing = false
        await alert.getByRole('button', { name: 'Try again' }).click()
        await expect(player(page, 'Alpha')).toBeVisible()
        await expect(alert).toHaveCount(0)
    })
})

test('a failed refresh keeps the rows and says so', async ({ page }) => {
    let failing = false
    await open(page, '/rush-rating', url => failing ? { status: 500, json: { success: false, error: 'down' } } : ok(served(url.search.slice(1))))
    await expect(player(page, 'Alpha')).toBeVisible()
    await tab(page, 'This Month').click()
    await expectTab(page, TABS[1])
    failing = true
    await page.goBack()
    await expect(main(page).getByRole('alert')).toContainText('The ranking could not be refreshed.')
    await expect(player(page, 'Alpha')).toBeVisible()
})

test('nothing scrolls sideways at 360 px, and the rules stay within three lines', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await openSignedIn(page)
    await expect(main(page).getByRole('region', { name: 'Your place' })).toBeVisible()
    await expect(main(page).getByRole('list', { name: 'Rush Rating ranking' })).toBeVisible()

    const rules = await main(page).getByText(/contested maps pay more/).evaluate(element => {
        const range = document.createRange()
        range.selectNodeContents(element)
        return new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size
    })
    expect(rules).toBeLessThanOrEqual(3)

    for (const [name] of TABS) {
        await tab(page, name).click()
        await expect(tab(page, name)).toHaveAttribute('aria-current', 'page')
        expect(await horizontalOverflow(page), name).toBeLessThanOrEqual(1)
        const tabs = main(page).getByRole('navigation', { name: 'Rush Rating tabs' })
        expect(await tabs.evaluate(element => element.scrollWidth - element.clientWidth), `${name}: every tab fits`).toBeLessThanOrEqual(0)
    }
})

test('the paging controls fit on phones and small tablets, on a middle page too', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await open(page)
    for (const shown of ['#11', '#21', '#31', '#41']) {
        await main(page).getByRole('button', { name: 'Next ›' }).filter({ visible: true }).click()
        await expect(main(page).getByText(shown, { exact: true })).toBeVisible()
    }
    for (const width of [360, 640, 673]) {
        await page.setViewportSize({ width, height: 780 })
        const next = main(page).getByRole('button', { name: 'Next ›' }).filter({ visible: true })
        await expect(next).toBeVisible()
        const clipped = await next.evaluate(button => {
            const root = button.closest('.space-y-4')!
            return root.scrollWidth - root.clientWidth
        })
        expect(clipped, `${width}px`).toBeLessThanOrEqual(0)
    }
})
