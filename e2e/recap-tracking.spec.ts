import { expect, test, type Page } from '@playwright/test'
import type { RecapStatus, RecapViewPatch, RecapViewStart, SlideKey } from '../app/utils/api'
import { SLIDE_ORDER } from '../app/components/recap/tracker/trackerView'
import { communityRecapFixture, recapFixture, recapStatusFixture } from '../app/utils/fixtures/recapFixtures'
import { chooser, serveRecapApi, type RecapApiSetup, type RecapFakeApi } from './recapHarness'

const OWN = recapFixture('full')
const OTHER = recapFixture('full-pct')
const COMMUNITY_2026 = communityRecapFixture('community-2026')
const VIEWER = { id: OWN.player.id, alias: OWN.player.alias, flag: 'de' }
const VISITOR = '1b4e28ba-2fa1-41d2-883f-0016d3cca427'
const ZONE = 'America/Denver'
const STORED = recapStatusFixture('status-live')
const UNSAVED: RecapStatus = { ...STORED, me: STORED.me && { ...STORED.me, time_zone: null } }
const FIRST_LOAD = { timeout: 20_000 }
const OWN_READ = `/recap/2026/${OWN.player.id}`
const VIEWS = /^\/recap\/2026\/[^/]+\/views$/
const PATCHES = /^\/recap\/views\//

function signedIn(status: RecapStatus): RecapApiSetup {
    return { status, players: [OWN, OTHER], community: [COMMUNITY_2026], viewer: VIEWER }
}

const ANONYMOUS: RecapApiSetup = { status: { ...STORED, me: null }, players: [OWN, OTHER], community: [COMMUNITY_2026] }

function story(page: Page) {
    return page.locator('[data-recap-story]')
}

async function expectStoryOpen(page: Page) {
    await expect(page.getByRole('dialog', { name: /UTBT Recap 2026$/ })).toBeVisible(FIRST_LOAD)
}

async function step(page: Page, name: 'Next' | 'Back') {
    const button = story(page).getByRole('button', { name, exact: true })
    if (await button.isVisible()) {
        if (await button.isEnabled()) await button.click()
    } else await page.keyboard.press(name === 'Next' ? 'ArrowRight' : 'ArrowLeft')
}

async function viewStarts(api: RecapFakeApi): Promise<RecapViewStart[]> {
    await expect.poll(() => api.callsTo('POST', VIEWS).length, FIRST_LOAD).toBeGreaterThan(0)
    return api.callsTo('POST', VIEWS).map(call => call.body as RecapViewStart)
}

function patches(api: RecapFakeApi): RecapViewPatch[] {
    return api.callsTo('PATCH', PATCHES).map(call => call.body as RecapViewPatch)
}

async function settle(page: Page) {
    await page.waitForTimeout(1500)
}

test.use({ timezoneId: ZONE })

test.beforeEach(async ({ page }) => {
    page.on('pageerror', error => console.error('BROWSER PAGE ERROR:', error.message))
})

test.describe('the saved time zone', () => {

    test('the first own open saves the browser zone before reading the recap', async ({ context, page }) => {
        const api = await serveRecapApi(context, signedIn(UNSAVED))
        await page.goto('/recap/2026')
        await expectStoryOpen(page)
        const calls = api.calls()
        const saves = calls.filter(call => call.method === 'PUT' && call.path === '/recap/me/preferences')
        expect(saves.map(call => call.body)).toEqual([{ time_zone: ZONE }])
        const saveAt = calls.indexOf(saves[0])
        const readAt = calls.findIndex(call => call.method === 'GET' && call.path === OWN_READ)
        expect(readAt).toBeGreaterThan(saveAt)
    })

    test('an open with a stored zone saves none', async ({ context, page }) => {
        const api = await serveRecapApi(context, signedIn(STORED))
        await page.goto('/recap/2026')
        await expectStoryOpen(page)
        expect(api.callsTo('GET', OWN_READ).length).toBeGreaterThan(0)
        expect(api.callsTo('PUT', '/recap/me/preferences')).toHaveLength(0)
    })

    test('opening another player\'s recap saves none', async ({ context, page }) => {
        const api = await serveRecapApi(context, signedIn(UNSAVED))
        await page.goto(`/recap/2026/${OTHER.player.id}`)
        await expectStoryOpen(page)
        expect(api.callsTo('PUT', '/recap/me/preferences')).toHaveLength(0)
    })
})

test.describe('the view tracker', () => {
    test('a signed-in open of your own recap starts one view from self', async ({ context, page }) => {
        const api = await serveRecapApi(context, signedIn(STORED))
        await page.goto('/recap/2026')
        await expectStoryOpen(page)
        const starts = await viewStarts(api)
        await settle(page)
        expect(api.callsTo('POST', VIEWS)).toHaveLength(1)
        expect(starts[0]).toEqual({ source: 'self', slide_count: expect.any(Number) })
        expect(starts[0].slide_count).toBeGreaterThan(0)
        expect(api.callsTo('POST', VIEWS)[0].path).toBe(`${OWN_READ}/views`)
    })

    test('the chooser starts no view, and picking your own starts one from self', async ({ context, page }) => {
        const api = await serveRecapApi(context, signedIn(STORED))
        await page.goto('/recap')
        await expect(chooser(page)).toBeVisible(FIRST_LOAD)
        await settle(page)
        expect(api.callsTo('POST', VIEWS)).toHaveLength(0)
        await chooser(page).getByRole('button', { name: 'Open Your Recap', exact: true }).click()
        const starts = await viewStarts(api)
        expect(starts).toEqual([{ source: 'self', slide_count: expect.any(Number) }])
        expect(api.callsTo('POST', VIEWS)[0].path).toBe(`${OWN_READ}/views`)
    })

    test('a signed-in open of a link starts a view from link', async ({ context, page }) => {
        const api = await serveRecapApi(context, signedIn(STORED))
        await page.goto(`/recap/2026/${OTHER.player.id}`)
        await expectStoryOpen(page)
        const starts = await viewStarts(api)
        expect(starts).toEqual([{ source: 'link', slide_count: expect.any(Number) }])
    })

    test('stepping forward sends forward-only, batched progress and one finish', async ({ context, page }) => {
        const api = await serveRecapApi(context, signedIn(STORED))
        await page.goto('/recap/2026')
        await expectStoryOpen(page)
        const [{ slide_count: slideCount }] = await viewStarts(api)
        for (let index = 1; index < slideCount; index++) {
            await step(page, 'Next')
            if (index === 2) await step(page, 'Back')
            if (index === 2) await step(page, 'Next')
        }
        await expect.poll(() => patches(api).some(patch => patch.finished), FIRST_LOAD).toBe(true)
        await step(page, 'Back')
        await step(page, 'Next')
        await settle(page)
        await settle(page)

        const sent = patches(api)
        expect(sent.filter(patch => patch.finished)).toHaveLength(1)
        const furthest = sent.map(patch => patch.furthest_slide).filter((slide): slide is SlideKey => !!slide)
        const ranks = furthest.map(slide => SLIDE_ORDER.indexOf(slide))
        expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
        expect(new Set(ranks).size).toBe(ranks.length)
        expect(furthest.at(-1)).toBe('summary')
        expect(sent.length).toBeLessThanOrEqual(Math.min(slideCount, 4))
    })

    test('a null view sends no progress', async ({ context, page }) => {
        const api = await serveRecapApi(context, signedIn(STORED))
        const starts: unknown[] = []
        await page.route(/https:\/\/api\.utbt\.net\/recap\/2026\/[^/]+\/views\/?$/, async route => {
            if (route.request().method() === 'OPTIONS') return route.fallback()
            starts.push(route.request().postDataJSON())
            return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { success: true, data: { view: null } } })
        })
        await page.goto('/recap/2026')
        await expectStoryOpen(page)
        await expect.poll(() => starts.length, FIRST_LOAD).toBe(1)
        await step(page, 'Next')
        await settle(page)
        await settle(page)
        expect(api.callsTo('PATCH', PATCHES)).toHaveLength(0)
    })

    test('an anonymous visitor without consent sends no view request', async ({ context, page }) => {
        const api = await serveRecapApi(context, ANONYMOUS)
        await context.addInitScript(visitor => localStorage.setItem('utbt:analyticsVisitor:v1', visitor), VISITOR)
        await page.goto(`/recap/2026/${OWN.player.id}`)
        await expectStoryOpen(page)
        await step(page, 'Next')
        await settle(page)
        await settle(page)
        expect(api.callsTo('POST', VIEWS)).toHaveLength(0)
        expect(api.callsTo('PATCH', PATCHES)).toHaveLength(0)
    })

    test('an anonymous visitor with consent sends the visitor id', async ({ context, page }) => {
        const api = await serveRecapApi(context, ANONYMOUS)
        await context.addInitScript(visitor => {
            localStorage.setItem('utbt:analyticsConsent:v1', 'granted')
            localStorage.setItem('utbt:analyticsVisitor:v1', visitor)
        }, VISITOR)
        await page.goto(`/recap/2026/${OWN.player.id}`)
        await expectStoryOpen(page)
        const starts = await viewStarts(api)
        expect(starts).toEqual([{ source: 'link', slide_count: expect.any(Number), session: VISITOR }])
        await expect.poll(async () => {
            const finished = patches(api).some(patch => patch.finished)
            if (!finished) await step(page, 'Next')
            return finished
        }, FIRST_LOAD).toBe(true)
    })
})
