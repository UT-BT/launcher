import { expect, test, type Page } from '@playwright/test'
import { recapFixture, recapStatusFixture } from '../app/utils/fixtures/recapFixtures'
import { serveRecapApi, type RecapApiSetup } from './recapHarness'

const OWN = recapFixture('full')
const OTHER = recapFixture('full-pct')
const OTHER_2025 = { ...recapFixture('full-pct'), year: 2025 }
const VIEWER = { id: OWN.player.id, alias: OWN.player.alias, flag: 'de' }
const LIVE = recapStatusFixture('status-live')

const SIGNED_IN: RecapApiSetup = {
    status: LIVE,
    players: [OWN, OTHER, OTHER_2025],
    years: { [OTHER.player.id]: [2025, 2026] },
    viewer: VIEWER,
}

const FIRST_LOAD = { timeout: 20_000 }
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }

function chip(page: Page) {
    return page.getByRole('button', { name: /^Recap/ })
}

function hideSwitch(page: Page) {
    return page.getByRole('switch', { name: /Hide my Recap/ })
}

async function openPrivacy(page: Page) {
    await expect(page.locator('aside#app-navigation')).toBeAttached(FIRST_LOAD)
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('open-settings', { detail: { section: 'launcher-privacy' } })))
    await expect(page.getByRole('heading', { name: /Privacy & Data/ })).toBeVisible(FIRST_LOAD)
}

test.beforeEach(async ({ page }) => {
    page.on('pageerror', error => console.error('BROWSER PAGE ERROR:', error.message))
})

test.describe('the profile chip', () => {
    test('a profile with years shows the chip, and it opens that player\'s newest recap', async ({ context, page }) => {
        const api = await serveRecapApi(context, SIGNED_IN)
        await page.goto(`/players/${OTHER.player.id}`)
        await expect(chip(page)).toBeVisible(FIRST_LOAD)
        await expect(chip(page)).toContainText('2026 · 2025')
        expect(api.callsTo('GET', `/recap/users/${OTHER.player.id}`)).toHaveLength(1)

        await chip(page).click()
        await expect(page).toHaveURL(new RegExp(`/recap/2026/${OTHER.player.id}$`))
        await expect(async () => {
            const current = await page.locator('[data-recap-story] [data-story-slide]').getAttribute('data-story-slide', { timeout: 1_000 })
            if (current !== 'summary') await page.keyboard.press('ArrowRight')
            expect(current).toBe('summary')
        }).toPass(FIRST_LOAD)
        await expect(page.locator('[data-recap-story]')).toContainText(OTHER.player.alias)
        expect(api.callsTo('GET', `/recap/2026/${OTHER.player.id}`).length).toBeGreaterThan(0)
        expect(api.callsTo('GET', `/recap/2025/${OTHER.player.id}`)).toHaveLength(0)
    })

    test('a profile whose years read 404s shows no chip', async ({ context, page }) => {
        const api = await serveRecapApi(context, SIGNED_IN)
        await page.route(/https:\/\/api\.utbt\.net\/recap\/users\/.*/, route => route.fulfill({
            status: 404,
            headers: CORS,
            json: { success: false, error: 'Not found' },
        }))
        const read = page.waitForResponse(response => response.url().includes(`/recap/users/${OTHER.player.id}`))
        await page.goto(`/players/${OTHER.player.id}`)
        await read
        await expect(page.locator('h1')).toBeVisible(FIRST_LOAD)
        await expect(chip(page)).toHaveCount(0)
        expect(api.callsTo('GET', /^\/recap\/users\//)).toHaveLength(0)
    })

    test('an empty list shows no chip', async ({ context, page }) => {
        const api = await serveRecapApi(context, { ...SIGNED_IN, years: {} })
        await page.goto(`/players/${OTHER.player.id}`)
        await expect.poll(() => api.callsTo('GET', `/recap/users/${OTHER.player.id}`).length, FIRST_LOAD).toBe(1)
        await expect(page.locator('h1')).toBeVisible()
        await expect(chip(page)).toHaveCount(0)
    })

    test('a status 404 asks for no years and shows no chip', async ({ context, page }) => {
        const api = await serveRecapApi(context, { ...SIGNED_IN, status: null })
        await page.goto(`/players/${OTHER.player.id}`)
        await expect.poll(() => api.callsTo('GET', '/recap/status').length, FIRST_LOAD).toBe(1)
        await expect(page.locator('h1')).toBeVisible()
        await expect(chip(page)).toHaveCount(0)
        expect(api.callsTo('GET', /^\/recap\/users\//)).toHaveLength(0)
    })
})

test.describe('the privacy row', () => {
    test('the toggle sends {hidden: true}, then {hidden: false}, and the status follows', async ({ context, page }) => {
        const api = await serveRecapApi(context, SIGNED_IN)
        await page.goto('/')
        await openPrivacy(page)
        await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'false')

        await hideSwitch(page).click()
        await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'true')
        await expect.poll(() => api.callsTo('PUT', '/recap/me/preferences').map(call => call.body)).toEqual([{ hidden: true }])
        await expect(hideSwitch(page)).toBeEnabled()

        await page.keyboard.press('Escape')
        await expect(page.getByRole('heading', { name: /Privacy & Data/ })).toHaveCount(0)
        await openPrivacy(page)
        await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'true')

        await hideSwitch(page).click()
        await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'false')
        await expect.poll(() => api.callsTo('PUT', '/recap/me/preferences').map(call => call.body)).toEqual([{ hidden: true }, { hidden: false }])
        expect(api.callsTo('GET', '/recap/status')).toHaveLength(1)
    })

    test('a failed write reverts the switch and says so', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        let release: () => void = () => undefined
        const held = new Promise<void>(resolve => { release = resolve })
        await page.route(/https:\/\/api\.utbt\.net\/recap\/me\/preferences$/, async route => {
            if (route.request().method() === 'OPTIONS') return route.fallback()
            await held
            return route.fulfill({
                status: 500,
                headers: CORS,
                json: { success: false, error: 'Server error' },
            })
        })
        await page.goto('/')
        await openPrivacy(page)

        await hideSwitch(page).click()
        await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'true')
        release()
        await expect(page.getByRole('alert').filter({ hasText: /Recap setting/ })).toBeVisible()
        await expect(hideSwitch(page)).toHaveAttribute('aria-checked', 'false')
    })

    test('the row is hidden when status has no me', async ({ context, page }) => {
        await serveRecapApi(context, { ...SIGNED_IN, status: { ...LIVE, me: null } })
        await page.goto('/')
        await openPrivacy(page)
        await expect(page.getByText('Pseudonymous usage analytics')).toBeVisible()
        await expect(hideSwitch(page)).toHaveCount(0)
    })

    test('the row is hidden when status is 404', async ({ context, page }) => {
        const api = await serveRecapApi(context, { ...SIGNED_IN, status: null })
        await page.goto('/')
        await openPrivacy(page)
        await expect.poll(() => api.callsTo('GET', '/recap/status').length).toBe(1)
        await expect(page.getByText('Pseudonymous usage analytics')).toBeVisible()
        await expect(hideSwitch(page)).toHaveCount(0)
    })
})
