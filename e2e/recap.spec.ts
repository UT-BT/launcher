import { expect, test, type Page } from '@playwright/test'
import { communityRecapFixture, recapFixture, recapStatusFixture } from '../app/utils/fixtures/recapFixtures'
import { serveRecapApi, type RecapApiSetup } from './recapHarness'

const OWN = recapFixture('full')
const OTHER = recapFixture('full-pct')
const OWN_2023 = { ...recapFixture('full'), year: 2023 }
const COMMUNITY_2026 = communityRecapFixture('community-2026')
const COMMUNITY_2022 = communityRecapFixture('community-2022')
const MISSING_ID = '900000000010000099'
const VIEWER = { id: OWN.player.id, alias: OWN.player.alias, flag: 'de' }

const SIGNED_IN: RecapApiSetup = {
    status: recapStatusFixture('status-live'),
    players: [OWN, OWN_2023, OTHER],
    community: [COMMUNITY_2026, COMMUNITY_2022],
    viewer: VIEWER,
}

const ANONYMOUS: RecapApiSetup = {
    status: { ...recapStatusFixture('status-live'), me: null },
    players: [OWN, OTHER],
    community: [COMMUNITY_2026, COMMUNITY_2022],
}

const FIRST_LOAD = { timeout: 20_000 }

function story(page: Page) {
    return page.locator('[data-recap-story]')
}

function slide(page: Page) {
    return story(page).locator('[data-story-slide]')
}

async function expectStory(page: Page, key: 'summary' | 'community-summary', text: string) {
    await expect(slide(page)).toHaveAttribute('data-story-slide', /.+/, FIRST_LOAD)
    await expect(async () => {
        if (await slide(page).getAttribute('data-story-slide') !== key) await page.keyboard.press('ArrowRight')
        await expect(slide(page)).toHaveAttribute('data-story-slide', key, { timeout: 500 })
    }).toPass(FIRST_LOAD)
    await expect(slide(page)).toContainText(text)
}

async function openInApp(page: Page, path: string) {
    await page.evaluate(next => {
        window.history.pushState(null, '', next)
        window.dispatchEvent(new PopStateEvent('popstate', { state: null }))
    }, path)
}

test.beforeEach(async ({ page }) => {
    page.on('pageerror', error => console.error('BROWSER PAGE ERROR:', error.message))
})

test.describe('the story routes', () => {
    test('/recap opens the signed-in player\'s newest year', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await page.goto('/recap')
        await expectStory(page, 'summary', OWN.player.alias)
        await expect(slide(page)).toContainText('UTBT Recap 2026')
        await expect(page.getByRole('dialog', { name: 'UTBT Recap 2026' })).toBeVisible()
    })

    test('/recap opens the community story for a visitor', async ({ context, page }) => {
        await serveRecapApi(context, ANONYMOUS)
        await page.goto('/recap')
        await expectStory(page, 'community-summary', 'UTBT Recap 2026')
        await expect(story(page).locator('[data-recap-notice]')).toHaveCount(0)
    })

    test('/recap/<year> opens your own year, or the community story when you have none', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await page.goto('/recap/2023')
        await expectStory(page, 'summary', OWN.player.alias)
        await expect(slide(page)).toContainText('UTBT Recap 2023')

        await page.goto('/recap/2022')
        await expectStory(page, 'community-summary', 'UTBT Recap 2022')
    })

    test('/recap/<year>/<id> opens that player\'s story', async ({ context, page }) => {
        const api = await serveRecapApi(context, SIGNED_IN)
        await page.goto(`/recap/2026/${OTHER.player.id}`)
        await expectStory(page, 'summary', OTHER.player.alias)
        expect(api.callsTo('GET', '/recap/status')).toHaveLength(1)
    })

    test('a player with nothing to show falls back to the community story with one neutral line', async ({ context, page }) => {
        await serveRecapApi(context, ANONYMOUS)
        await page.goto(`/recap/2026/${MISSING_ID}`)
        await expectStory(page, 'community-summary', 'UTBT Recap 2026')
        await expect(story(page).locator('[data-recap-notice]')).toHaveText("There's no Recap to show here.")
    })

    test('a status 404 closes to Home', async ({ context, page }) => {
        const api = await serveRecapApi(context, { ...SIGNED_IN, status: null })
        await page.goto('/recap')
        await expect(page).toHaveURL(/\/$/, FIRST_LOAD)
        await expect(story(page)).toHaveCount(0)
        expect(api.callsTo('GET', '/recap/status')).toHaveLength(1)
        expect(api.calls().filter(call => call.path !== '/recap/status')).toEqual([])
    })

    test('a year that is not live closes to Home', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await page.goto('/recap/2019')
        await expect(page).toHaveURL(/\/$/, FIRST_LOAD)
        await expect(story(page)).toHaveCount(0)
    })
})

test.describe('the story window', () => {
    test('covers the whole window, app chrome included', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await page.goto('/recap')
        await expectStory(page, 'summary', OWN.player.alias)
        const covered = await page.evaluate(() => {
            const root = document.querySelector('[data-recap-story]')
            const width = window.innerWidth
            const height = window.innerHeight
            const points = [[1, 1], [width - 2, 1], [1, height - 2], [width - 2, height - 2], [width / 2, height / 2], [24, height / 2], [width / 2, height - 24], [width / 2, 24]]
            return points.map(([x, y]) => !!root && root.contains(document.elementFromPoint(x, y)))
        })
        expect(covered.every(Boolean)).toBe(true)
        const box = await story(page).boundingBox()
        const viewport = page.viewportSize()
        expect(box).toEqual({ x: 0, y: 0, width: viewport?.width, height: viewport?.height })
    })

    test('the close button returns to the previous view', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await page.goto('/servers')
        await expect(page.locator('main')).toBeVisible(FIRST_LOAD)
        await openInApp(page, '/recap')
        await expectStory(page, 'summary', OWN.player.alias)
        await story(page).getByRole('button', { name: 'Close' }).click()
        await expect(story(page)).toHaveCount(0)
        await expect(page).toHaveURL(/\/servers$/)
    })

    test('the close button goes Home when the story was the first page', async ({ context, page }) => {
        await serveRecapApi(context, ANONYMOUS)
        await page.goto(`/recap/2026/${OTHER.player.id}`)
        await expectStory(page, 'summary', OTHER.player.alias)
        await story(page).getByRole('button', { name: 'Close' }).click()
        await expect(story(page)).toHaveCount(0)
        await expect(page).toHaveURL(/\/$/)
    })
})
