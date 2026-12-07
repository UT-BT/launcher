import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { communityRecapFixture, recapFixture, recapStatusFixture } from '../app/utils/fixtures/recapFixtures'
import { RECAP_BANNER_DISMISSED_KEY, RECAP_POPUP_SEEN_KEY } from '../app/components/recap/recapSeenKeys'
import { chooser, serveRecapApi, type RecapApiSetup } from './recapHarness'

const FEATURED = recapStatusFixture('status-featured')
const OWN = recapFixture('full')
const COMMUNITY_2026 = communityRecapFixture('community-2026')
const VIEWER = { id: OWN.player.id, alias: OWN.player.alias, flag: 'de' }

const VISITOR: RecapApiSetup = { status: { ...FEATURED, me: null }, community: [COMMUNITY_2026] }
const PLAYER: RecapApiSetup = { status: FEATURED, players: [OWN], community: [COMMUNITY_2026], viewer: VIEWER }

const FIRST_LOAD = { timeout: 20_000 }
const SETTLE_MS = 4000

async function optIn(context: BrowserContext, keys: string[]) {
    await context.addInitScript(list => {
        if (sessionStorage.getItem('e2e:recapEntryOptIn')) return
        sessionStorage.setItem('e2e:recapEntryOptIn', '1')
        for (const key of list) localStorage.removeItem(key)
    }, keys)
}

async function asAPerson(context: BrowserContext) {
    await context.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false })
    })
}

async function openSidebar(page: Page) {
    const menu = page.getByRole('button', { name: 'Open navigation' })
    if (await menu.isVisible()) {
        await menu.click()
        await expect(menu).toHaveAttribute('aria-expanded', 'true')
    }
    return page.locator('#app-navigation')
}

function sidebarItem(page: Page) {
    return page.locator('#app-navigation').getByRole('link', { name: 'Recap', exact: true })
}

function banner(page: Page) {
    return page.locator('[data-recap-banner]')
}

function popup(page: Page) {
    return page.locator('[data-modal-backdrop]').filter({ has: page.locator('[data-recap-popup]') })
}

function story(page: Page) {
    return page.locator('[data-recap-story]')
}

async function storedYears(page: Page, key: string): Promise<unknown> {
    return page.evaluate(name => JSON.parse(localStorage.getItem(name) ?? 'null'), key)
}

async function homeReady(page: Page) {
    await expect(page.locator('main')).toBeVisible(FIRST_LOAD)
}

test.beforeEach(async ({ page }) => {
    page.on('pageerror', error => console.error('BROWSER PAGE ERROR:', error.message))
})

test.describe('nothing live', () => {
    test('a status 404 shows no sidebar item, banner or popup', async ({ context, page }) => {
        await asAPerson(context)
        await optIn(context, [RECAP_POPUP_SEEN_KEY, RECAP_BANNER_DISMISSED_KEY])
        const api = await serveRecapApi(context, { status: null })
        await page.goto('/')
        await homeReady(page)
        await expect.poll(() => api.callsTo('GET', '/recap/status').length).toBe(1)
        await page.waitForTimeout(SETTLE_MS)
        await openSidebar(page)
        await expect(page.locator('#app-navigation').getByRole('link', { name: 'Maps', exact: true })).toBeVisible()
        await expect(sidebarItem(page)).toHaveCount(0)
        await expect(banner(page)).toHaveCount(0)
        await expect(popup(page)).toHaveCount(0)
        expect(await storedYears(page, RECAP_POPUP_SEEN_KEY)).toBeNull()
    })

    test('a live status without a featured year shows no sidebar item or banner', async ({ context, page }) => {
        await optIn(context, [RECAP_BANNER_DISMISSED_KEY])
        await serveRecapApi(context, { ...VISITOR, status: { ...recapStatusFixture('status-live'), me: null } })
        await page.goto('/')
        await homeReady(page)
        await openSidebar(page)
        await expect(page.locator('#app-navigation').getByRole('link', { name: 'Maps', exact: true })).toBeVisible()
        await page.waitForTimeout(1000)
        await expect(sidebarItem(page)).toHaveCount(0)
        await expect(banner(page)).toHaveCount(0)
    })
})

test.describe('a featured year', () => {
    test('shows the sidebar item, which opens the story chooser', async ({ context, page }) => {
        await serveRecapApi(context, VISITOR)
        await page.goto('/')
        await homeReady(page)
        await openSidebar(page)
        await expect(sidebarItem(page)).toBeVisible(FIRST_LOAD)
        await sidebarItem(page).click()
        await expect(chooser(page)).toBeVisible(FIRST_LOAD)
        await expect(page).toHaveURL(/\/recap$/)
    })

    test('shows the banner with the community wording, which opens the same chooser as the sidebar', async ({ context, page }) => {
        await optIn(context, [RECAP_BANNER_DISMISSED_KEY])
        await serveRecapApi(context, VISITOR)
        await page.goto('/')
        await expect(banner(page)).toBeVisible(FIRST_LOAD)
        await expect(banner(page)).toContainText('UTBT Recap 2026 is here')
        await banner(page).getByRole('link', { name: 'Open the Recap' }).click()
        await expect(chooser(page)).toBeVisible(FIRST_LOAD)
        await expect(page).toHaveURL(/\/recap$/)
        await expect(chooser(page).getByRole('button', { name: 'Log In to See Yours' })).toBeVisible()
        await expect(chooser(page).getByRole('button', { name: 'Open the Community Recap' })).toBeVisible()
    })

    test('speaks to a signed-in player with a recap in the banner, and the chooser opens their story', async ({ context, page }) => {
        await optIn(context, [RECAP_BANNER_DISMISSED_KEY])
        await serveRecapApi(context, PLAYER)
        await page.goto('/')
        await expect(banner(page)).toContainText('Your 2026 UTBT Recap is here', FIRST_LOAD)
        await banner(page).getByRole('link', { name: 'Open Your Recap', exact: true }).click()
        await expect(chooser(page)).toBeVisible(FIRST_LOAD)
        await expect(page).toHaveURL(/\/recap$/)
        await chooser(page).getByRole('button', { name: 'Open Your Recap', exact: true }).click()
        await expect(page).toHaveURL(new RegExp(`/recap/2026/${OWN.player.id}$`), FIRST_LOAD)
        await expect(story(page).locator('[data-story-slide]')).toHaveAttribute('data-story-slide', /.+/, FIRST_LOAD)
    })

    test('a dismissed banner stays gone after a reload', async ({ context, page }) => {
        await optIn(context, [RECAP_BANNER_DISMISSED_KEY])
        await serveRecapApi(context, VISITOR)
        await page.goto('/')
        await expect(banner(page)).toBeVisible(FIRST_LOAD)
        await banner(page).getByRole('button', { name: 'Dismiss the Recap banner' }).click()
        await expect(banner(page)).toHaveCount(0)
        expect(await storedYears(page, RECAP_BANNER_DISMISSED_KEY)).toEqual([2026])

        await page.reload()
        await homeReady(page)
        await openSidebar(page)
        await expect(sidebarItem(page)).toBeVisible(FIRST_LOAD)
        await expect(banner(page)).toHaveCount(0)
    })
})

test.describe('the one-time popup', () => {
    test('shows a visitor the community wording exactly once', async ({ context, page }) => {
        await asAPerson(context)
        await optIn(context, [RECAP_POPUP_SEEN_KEY])
        await serveRecapApi(context, VISITOR)
        await page.goto('/')
        await expect(popup(page)).toBeVisible(FIRST_LOAD)
        await expect(popup(page)).toContainText('UTBT Recap 2026 is here')
        expect(await storedYears(page, RECAP_POPUP_SEEN_KEY)).toEqual([2026])
        await popup(page).getByRole('button', { name: 'Later' }).click()
        await expect(popup(page)).toHaveCount(0)

        await page.reload()
        await homeReady(page)
        await page.waitForTimeout(SETTLE_MS)
        await expect(popup(page)).toHaveCount(0)
    })

    test('speaks to a signed-in player and opens the chooser', async ({ context, page }) => {
        await asAPerson(context)
        await optIn(context, [RECAP_POPUP_SEEN_KEY])
        await serveRecapApi(context, PLAYER)
        await page.goto('/')
        await expect(popup(page)).toBeVisible(FIRST_LOAD)
        await expect(popup(page)).toContainText('Your 2026 UTBT Recap is here')
        await popup(page).getByRole('link', { name: 'Open Your Recap', exact: true }).click()
        await expect(popup(page)).toHaveCount(0)
        await expect(chooser(page)).toBeVisible(FIRST_LOAD)
        await expect(page).toHaveURL(/\/recap$/)
        await expect(chooser(page).getByRole('button', { name: 'Open Your Recap', exact: true })).toBeVisible()
    })

    test('is never shown to an automated browser', async ({ context, page }) => {
        await optIn(context, [RECAP_POPUP_SEEN_KEY])
        await serveRecapApi(context, VISITOR)
        await page.goto('/')
        await homeReady(page)
        await page.waitForTimeout(SETTLE_MS)
        await expect(popup(page)).toHaveCount(0)
        expect(await storedYears(page, RECAP_POPUP_SEEN_KEY)).toBeNull()
    })

    test('stays away when the first page is the story itself, and counts as seen', async ({ context, page }) => {
        await asAPerson(context)
        await optIn(context, [RECAP_POPUP_SEEN_KEY])
        await serveRecapApi(context, VISITOR)
        await page.goto('/recap/2026')
        await expect(story(page)).toBeVisible(FIRST_LOAD)
        await expect.poll(() => storedYears(page, RECAP_POPUP_SEEN_KEY), { timeout: 15_000 }).toEqual([2026])
        await expect(popup(page)).toHaveCount(0)
    })
})
