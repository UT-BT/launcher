import { readFile } from 'node:fs/promises'
import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test'
import type { PlayerRecap, RecapStatus, RecapViewPatch, RecapViewStart } from '../app/utils/api'
import { communityRecapFixture, recapFixture, recapStatusFixture } from '../app/utils/fixtures/recapFixtures'
import type { Person } from './mobile/fixtures/synthetic/people'
import { serveRecapApi, type RecapApiSetup, type RecapFakeApi } from './recapHarness'

const OWN = recapFixture('full')
const OWN_2025: PlayerRecap = { ...recapFixture('full'), year: 2025 }
const OTHER = recapFixture('full-pct')
const HIDDEN = recapFixture('hidden-self')
const COMMUNITY_2026 = communityRecapFixture('community-2026')
const LIVE = recapStatusFixture('status-live')
const OWNER_STATUS = recapStatusFixture('status-owner')
const FIRST_LOAD = { timeout: 20_000 }
const PNG_SIGNATURE = '89504e470d0a1a0a'
const CARD_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
const CORS = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
}
const PATCHES = /^\/recap\/views\//

function personOf(recap: PlayerRecap): Person {
    return { id: recap.player.id, alias: recap.player.alias, flag: 'de' }
}

const VIEWER = personOf(OWN)
const STRANGER: Person = { id: '900000000000010098', alias: 'QuietLark', flag: 'nl' }
const STRANGER_STATUS: RecapStatus = { ...LIVE, me: { years: [], hidden: false, time_zone: 'Europe/Amsterdam' } }

type CardRequest = { format: string | null; path: string; authorization: string | null }

interface CardServer {
    requests: CardRequest[]
    fail: (format: string) => void
}

async function serveCards(context: BrowserContext): Promise<CardServer> {
    const requests: CardRequest[] = []
    const failing = new Set<string>()
    await context.route(/https:\/\/api\.utbt\.net\/recap\/\d{4}\/[^/]+\/card\.png.*/, async (route: Route) => {
        const request = route.request()
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
        const url = new URL(request.url())
        const format = url.searchParams.get('format')
        requests.push({ format, path: url.pathname, authorization: await request.headerValue('authorization') })
        if (format && failing.has(format)) return route.fulfill({ status: 500, headers: CORS, json: { success: false, error: 'boom' } })
        return route.fulfill({ status: 200, headers: { ...CORS, 'content-disposition': 'attachment' }, contentType: 'image/png', body: CARD_PNG })
    })
    return { requests, fail: format => failing.add(format) }
}

async function open(context: BrowserContext, page: Page, setup: RecapApiSetup, path: string): Promise<{ api: RecapFakeApi; cards: CardServer }> {
    const api = await serveRecapApi(context, setup)
    const cards = await serveCards(context)
    await page.goto(path)
    return { api, cards }
}

function story(page: Page) {
    return page.locator('[data-recap-story]')
}

function summary(page: Page) {
    return story(page).locator('[data-story-layer="current"] [data-summary]')
}

async function reachSummary(page: Page) {
    const slide = story(page).locator('[data-story-slide]')
    await expect(slide).toHaveAttribute('data-story-slide', /.+/, FIRST_LOAD)
    await expect(async () => {
        if (await slide.getAttribute('data-story-slide') !== 'summary') await page.keyboard.press('ArrowRight')
        await expect(slide).toHaveAttribute('data-story-slide', 'summary', { timeout: 500 })
    }).toPass(FIRST_LOAD)
    await expect(summary(page)).toBeVisible()
}

async function expectCardShown(page: Page, format: 'story' | 'square') {
    const card = summary(page).locator(`[data-summary-card="${format}"]`)
    await expect(card).toHaveAttribute('data-state', 'ready')
    await expect(card.getByRole('img')).toHaveAttribute('src', /^blob:/)
}

async function saveImage(page: Page): Promise<{ name: string; signature: string }> {
    const [download] = await Promise.all([
        page.waitForEvent('download'),
        summary(page).getByRole('button', { name: 'Save image' }).click(),
    ])
    const bytes = await readFile(await download.path())
    return { name: download.suggestedFilename(), signature: bytes.subarray(0, 8).toString('hex') }
}

function patches(api: RecapFakeApi): RecapViewPatch[] {
    return api.callsTo('PATCH', PATCHES).map(call => call.body as RecapViewPatch)
}

test.beforeEach(async ({ page }) => {
    page.on('pageerror', error => console.error('BROWSER PAGE ERROR:', error.message))
})

test.describe('the summary slide for the recap\'s player', () => {
    const SETUP: RecapApiSetup = { status: LIVE, players: [OWN, OWN_2025], community: [COMMUNITY_2026], viewer: VIEWER }

    test('preloads the story card when the story opens and shows it with the player\'s extras', async ({ context, page }) => {
        const { cards } = await open(context, page, SETUP, `/recap/2026/${OWN.player.id}`)
        await expect(story(page).locator('[data-story-slide]')).toHaveAttribute('data-story-slide', /.+/, FIRST_LOAD)
        await expect.poll(() => cards.requests.filter(request => request.format === 'story').length, FIRST_LOAD).toBeGreaterThan(0)
        expect(cards.requests[0]).toMatchObject({ format: 'story', path: `/recap/2026/${OWN.player.id}/card.png` })
        expect(cards.requests[0].authorization).toMatch(/^Bearer /)

        await reachSummary(page)
        await expectCardShown(page, 'story')
        expect(cards.requests.filter(request => request.format === 'story')).toHaveLength(1)
        await expect(summary(page).getByText('Viewed 37 times')).toBeVisible()
        await expect(summary(page).getByRole('switch')).not.toBeChecked()
        await expect(summary(page).getByText('Hidden from others')).toHaveCount(0)
        await expect(summary(page).getByRole('link', { name: 'Recap views' })).toHaveCount(0)
        await expect(summary(page).getByText(/^(See your own Recap|See the community Recap|Log in to see yours)$/)).toHaveCount(0)
        await expect(summary(page).getByRole('button', { name: '2026' })).toHaveAttribute('aria-current', 'page')
        await expect(summary(page).getByRole('navigation', { name: 'Other years' }).locator('button, a')).toHaveText(['2026', '2025', '2024', '2023'])
        await expect(summary(page).getByRole('link', { name: '2025' })).toHaveAttribute('href', `/recap/2025/${OWN.player.id}`)
    })

    test('Save downloads the story or the square card as a PNG and counts each download', async ({ context, page }) => {
        const { api, cards } = await open(context, page, SETUP, `/recap/2026/${OWN.player.id}`)
        await reachSummary(page)
        await expectCardShown(page, 'story')

        expect(await saveImage(page)).toEqual({ name: 'utbt-recap-2026-novatrail-story.png', signature: PNG_SIGNATURE })

        await summary(page).getByRole('radio', { name: /Square/ }).click()
        await expect(summary(page).getByRole('radio', { name: /Square/ })).toHaveAttribute('aria-checked', 'true')
        await expectCardShown(page, 'square')
        expect(await saveImage(page)).toEqual({ name: 'utbt-recap-2026-novatrail-square.png', signature: PNG_SIGNATURE })

        expect(cards.requests.map(request => request.format).sort()).toEqual(['square', 'story'])
        await expect.poll(() => patches(api).filter(patch => patch.card_download).length, FIRST_LOAD).toBe(2)
    })

    test('a failed save shows an error and leaves the slide working', async ({ context, page }) => {
        const { api, cards } = await open(context, page, SETUP, `/recap/2026/${OWN.player.id}`)
        cards.fail('square')
        await reachSummary(page)
        await summary(page).getByRole('radio', { name: /Square/ }).click()
        await expect(summary(page).locator('[data-summary-card="square"]')).toHaveAttribute('data-state', 'failed')

        await summary(page).getByRole('button', { name: 'Save image' }).click()
        await expect(summary(page).getByRole('alert')).toHaveText("Couldn't save the image. Try again.")
        await expect(summary(page).getByRole('button', { name: 'Save image' })).toBeEnabled()
        await expect(story(page).locator('[data-story-slide]')).toHaveAttribute('data-story-slide', 'summary')
        expect(patches(api).filter(patch => patch.card_download)).toEqual([])

        await summary(page).getByRole('radio', { name: /Story/ }).click()
        expect(await saveImage(page)).toEqual({ name: 'utbt-recap-2026-novatrail-story.png', signature: PNG_SIGNATURE })
    })

    test('Copy link copies the public link and counts the copy', async ({ context, page }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write'])
        const { api } = await open(context, page, SETUP, `/recap/2026/${OWN.player.id}`)
        await reachSummary(page)

        await summary(page).getByRole('button', { name: 'Copy link' }).click()
        await expect(summary(page).getByRole('button', { name: 'Link copied' })).toBeVisible()
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`https://utbt.net/recap/2026/${OWN.player.id}`)
        await expect.poll(() => patches(api).filter(patch => patch.link_copy).length, FIRST_LOAD).toBe(1)
    })

    test('the year switch opens that year\'s recap with the switcher as its source', async ({ context, page }) => {
        const { api } = await open(context, page, SETUP, `/recap/2026/${OWN.player.id}`)
        await reachSummary(page)

        await summary(page).getByRole('link', { name: '2025' }).click()
        await expect(page).toHaveURL(new RegExp(`/recap/2025/${OWN.player.id}$`))
        await expect(page.getByRole('dialog', { name: 'UTBT Recap 2025' })).toBeVisible(FIRST_LOAD)
        await expect.poll(() => api.callsTo('GET', `/recap/2025/${OWN.player.id}`).length, FIRST_LOAD).toBeGreaterThan(0)
        await expect.poll(() => api.callsTo('POST', `/recap/2025/${OWN.player.id}/views`).length, FIRST_LOAD).toBe(1)
        const start = api.callsTo('POST', `/recap/2025/${OWN.player.id}/views`)[0].body as RecapViewStart
        expect(start.source).toBe('switcher')

        await reachSummary(page)
        await expect(summary(page).getByRole('button', { name: '2025' })).toHaveAttribute('aria-current', 'page')
    })

    test('the hide toggle writes the preference and shows the hidden chip', async ({ context, page }) => {
        const { api } = await open(context, page, SETUP, `/recap/2026/${OWN.player.id}`)
        await reachSummary(page)

        await summary(page).getByRole('switch').click()
        await expect(summary(page).getByRole('switch')).toBeChecked()
        await expect(summary(page).getByText('Hidden from others')).toBeVisible()
        expect(api.callsTo('PUT', '/recap/me/preferences').map(call => call.body)).toEqual([{ hidden: true }])

        await summary(page).getByRole('switch').click()
        await expect(summary(page).getByRole('switch')).not.toBeChecked()
        await expect(summary(page).getByText('Hidden from others')).toHaveCount(0)
        expect(api.callsTo('PUT', '/recap/me/preferences').map(call => call.body)).toEqual([{ hidden: true }, { hidden: false }])
    })

    test('a hidden recap opens with the toggle on and the chip shown', async ({ context, page }) => {
        const status: RecapStatus = { ...LIVE, me: { years: HIDDEN.years, hidden: true, time_zone: 'Europe/Berlin' } }
        await open(context, page, { status, players: [HIDDEN], viewer: personOf(HIDDEN) }, `/recap/2026/${HIDDEN.player.id}`)
        await reachSummary(page)

        await expect(summary(page).getByRole('switch')).toBeChecked()
        await expect(summary(page).getByText('Hidden from others')).toBeVisible()
        await expect(summary(page).getByText(/^Viewed/)).toHaveCount(0)
    })

    test('the owner also gets a link to the owner page', async ({ context, page }) => {
        const owner: RecapStatus = { ...OWNER_STATUS, me: LIVE.me }
        await open(context, page, { ...SETUP, status: owner }, `/recap/2026/${OWN.player.id}`)
        await reachSummary(page)

        await summary(page).getByRole('link', { name: 'Recap views' }).click()
        await expect(page).toHaveURL(/\/admin\/recap$/)
    })
})

test.describe('the summary slide for everyone else', () => {
    test('another player\'s link ends with "See your own Recap", which opens yours', async ({ context, page }) => {
        const { api } = await open(context, page, { status: LIVE, players: [OWN, OTHER], community: [COMMUNITY_2026], viewer: VIEWER }, `/recap/2026/${OTHER.player.id}`)
        await reachSummary(page)

        await expect(summary(page).getByRole('switch')).toHaveCount(0)
        await expect(summary(page).getByText(/^Viewed/)).toHaveCount(0)
        await summary(page).getByRole('link', { name: 'See your own Recap' }).click()
        await expect(page).toHaveURL(/\/recap\/2026$/)
        await expect.poll(() => api.callsTo('GET', `/recap/2026/${OWN.player.id}`).length, FIRST_LOAD).toBeGreaterThan(0)
        await expect(story(page).locator('[data-story-slide]')).toHaveAttribute('data-story-slide', /.+/, FIRST_LOAD)
    })

    test('a signed-in player without a recap that year is sent to the community story', async ({ context, page }) => {
        const { api } = await open(context, page, { status: STRANGER_STATUS, players: [OTHER], community: [COMMUNITY_2026], viewer: STRANGER }, `/recap/2026/${OTHER.player.id}`)
        await reachSummary(page)

        await summary(page).getByRole('link', { name: 'See the community Recap' }).click()
        await expect(page).toHaveURL(/\/recap\/2026$/)
        await expect.poll(() => api.callsTo('GET', '/recap/2026').length, FIRST_LOAD).toBeGreaterThan(0)
    })

    test('an anonymous visitor is asked to log in and can still save and copy', async ({ context, page }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write'])
        const { cards } = await open(context, page, { status: { ...LIVE, me: null }, players: [OTHER], community: [COMMUNITY_2026] }, `/recap/2026/${OTHER.player.id}`)
        await reachSummary(page)

        await expect(summary(page).getByRole('button', { name: 'Log in to see yours' })).toBeVisible()
        await expect(summary(page).getByRole('switch')).toHaveCount(0)
        await expectCardShown(page, 'story')
        expect(cards.requests.every(request => request.authorization === null)).toBe(true)
        expect(await saveImage(page)).toEqual({ name: 'utbt-recap-2026-glimmervole-story.png', signature: PNG_SIGNATURE })
        await summary(page).getByRole('button', { name: 'Copy link' }).click()
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`https://utbt.net/recap/2026/${OTHER.player.id}`)
    })
})
