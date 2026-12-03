import { expect, test, type Page } from '@playwright/test'
import type { CommunityRecap, RecapStatus } from '../app/utils/api'
import { communityRecapFixture, recapFixture, recapStatusFixture } from '../app/utils/fixtures/recapFixtures'
import type { Person } from './mobile/fixtures/synthetic/people'
import { chooser, serveRecapApi, stepToSlide } from './recapHarness'

const COMMUNITY_2026 = communityRecapFixture('community-2026')
const COMMUNITY_2022 = communityRecapFixture('community-2022')
const OWN = recapFixture('full')
const HIDDEN = recapFixture('hidden-self')
const LIVE = recapStatusFixture('status-live')
const ANONYMOUS: RecapStatus = { ...LIVE, me: null }
const VIEWER: Person = { id: OWN.player.id, alias: OWN.player.alias, flag: 'de' }
const STRANGER: Person = { id: '900000000000010098', alias: 'QuietLark', flag: 'nl' }
const STRANGER_STATUS: RecapStatus = { ...LIVE, me: { years: [], hidden: false, time_zone: 'Europe/Amsterdam' } }
const DECEMBER = new Date('2026-12-20T12:00:00')
const NOVEMBER = new Date('2026-11-20T12:00:00')
const FIRST_LOAD = { timeout: 20_000 }
const NEUTRAL_LINE = "There's no Recap to show here."
const SLIDES_2026 = ['community-numbers', 'community-map', 'community-new-maps', 'community-day', 'community-cup', 'community-fame', 'community-summary']
const SLIDES_2022 = ['community-numbers', 'community-map', 'community-day', 'community-fame', 'community-summary']

function withoutCup(recap: CommunityRecap): CommunityRecap {
    const { cup: _cup, ...rest } = recap
    return rest
}

function story(page: Page) {
    return page.locator('[data-recap-story]')
}

function current(page: Page) {
    return story(page).locator('[data-story-layer="current"]')
}

function summary(page: Page) {
    return current(page).locator('[data-summary]')
}

function stage(page: Page) {
    return story(page).locator('[data-story-slide]')
}

function currentKey(page: Page): Promise<string | null> {
    return stage(page).getAttribute('data-story-slide')
}

async function firstSlide(page: Page): Promise<string> {
    await expect(stage(page)).toHaveAttribute('data-story-slide', /.+/, FIRST_LOAD)
    await page.keyboard.press('p')
    return (await currentKey(page)) ?? ''
}

async function walk(page: Page, first?: string): Promise<string[]> {
    const seen = [first ?? await firstSlide(page)]
    while (seen.at(-1) !== 'community-summary' && seen.length < 12) {
        const previous = seen.at(-1)
        await page.keyboard.press('ArrowRight')
        await expect.poll(() => currentKey(page), FIRST_LOAD).not.toBe(previous)
        seen.push((await currentKey(page)) ?? '')
    }
    return seen
}

async function reachSummary(page: Page) {
    await firstSlide(page)
    await stepToSlide(page, 'community-summary')
    await expect(summary(page)).toBeVisible()
}

async function chooseCommunity(page: Page) {
    await expect(chooser(page)).toBeVisible(FIRST_LOAD)
    await chooser(page).getByRole('button', { name: 'Open the Community Recap' }).click()
}

test.use({ contextOptions: { reducedMotion: 'reduce' } })

test.beforeEach(async ({ page }) => {
    page.on('pageerror', error => console.error('BROWSER PAGE ERROR:', error.message))
    await page.clock.setFixedTime(NOVEMBER)
})

test.describe('the community story', () => {
    test('a logged-out visitor who picks the community story on /recap plays every community slide and ends with "Log In to See Yours"', async ({ context, page }) => {
        const api = await serveRecapApi(context, { status: ANONYMOUS, community: [COMMUNITY_2026] })
        await page.goto('/recap')
        await chooseCommunity(page)

        expect(await walk(page)).toEqual(SLIDES_2026)
        await expect(summary(page).getByRole('button', { name: 'Log In to See Yours', exact: true })).toBeVisible()
        await expect(summary(page).getByRole('button', { name: /Save Image/i })).toHaveCount(0)
        await expect(summary(page).locator('[data-community-card]')).toContainText('18,433')
        await expect(story(page).locator('[data-recap-notice]')).toHaveCount(0)
        expect(api.callsTo('POST', /\/views$/)).toEqual([])
    })

    test('in December it opens on the gift box addressed to the UTBT community', async ({ context, page }) => {
        await page.clock.setFixedTime(DECEMBER)
        await serveRecapApi(context, { status: ANONYMOUS, community: [COMMUNITY_2026] })
        await page.goto('/recap')
        await chooseCommunity(page)

        expect(await firstSlide(page)).toBe('intro')
        await expect(current(page).locator('.recap-intro-to')).toHaveText('UTBT Community')
        await expect(current(page).locator('.recap-intro-title')).toHaveText("UTBT's 2026, wrapped.")
        await expect(current(page).locator('.recap-gift')).toBeVisible()
    })

    test('a caps-only year without a cup shows caps and skips the hours, new maps and cup', async ({ context, page }) => {
        await serveRecapApi(context, { status: ANONYMOUS, community: [COMMUNITY_2026, COMMUNITY_2022] })
        await page.goto('/recap/2022')

        const first = await firstSlide(page)
        expect(first).toBe('community-numbers')
        await expect(current(page).locator('[data-community-figures]')).toContainText('30,215')
        await expect(current(page).locator('[data-figure="hours"]')).toHaveCount(0)
        expect(await walk(page, first)).toEqual(SLIDES_2022)
    })

    test('a year without a cup has no cup slide', async ({ context, page }) => {
        await serveRecapApi(context, { status: ANONYMOUS, community: [withoutCup(COMMUNITY_2026)] })
        await page.goto('/recap/2026')

        expect(await walk(page)).toEqual(SLIDES_2026.filter(key => key !== 'community-cup'))
    })

    test('a hidden player\'s link shows the community story with the neutral line', async ({ context, page }) => {
        const api = await serveRecapApi(context, { status: ANONYMOUS, community: [COMMUNITY_2026] })
        await page.goto(`/recap/2026/${HIDDEN.player.id}`)

        expect(await firstSlide(page)).toBe('community-numbers')
        const notice = story(page).locator('[data-recap-notice]')
        await expect(notice).toHaveText(NEUTRAL_LINE)
        await expect(notice).toBeVisible()
        await expect(story(page).getByText(/hidden|banned|private/i)).toHaveCount(0)
        expect(await notice.evaluate(line => line.getBoundingClientRect().top)).toBeGreaterThan(await stage(page).evaluate(node => node.getBoundingClientRect().height / 2))
        await page.keyboard.press('ArrowRight')
        await expect(stage(page)).toHaveAttribute('data-story-slide', 'community-map')
        await expect(notice).toBeHidden()
        expect(api.callsTo('GET', `/recap/2026/${HIDDEN.player.id}`).length).toBeGreaterThan(0)
        expect(api.callsTo('POST', /\/views$/)).toEqual([])
    })

    test('the year switch opens the other year', async ({ context, page }) => {
        const api = await serveRecapApi(context, { status: ANONYMOUS, community: [COMMUNITY_2026, COMMUNITY_2022] })
        await page.goto('/recap/2026')
        await reachSummary(page)

        const years = summary(page).getByRole('navigation', { name: 'Other years' })
        await expect(summary(page).getByText('Other Years', { exact: true })).toBeVisible()
        await expect(years.getByRole('button', { name: '2026' })).toHaveAttribute('aria-current', 'page')
        await expect(years.getByRole('link', { name: '2022' })).toHaveAttribute('href', '/recap/2022')
        await years.getByRole('link', { name: '2022' }).click()
        await expect(page).toHaveURL(/\/recap\/2022$/)
        await expect.poll(() => api.callsTo('GET', '/recap/2022').length, FIRST_LOAD).toBeGreaterThan(0)
        await reachSummary(page)
        await expect(current(page).locator('[data-slide-label]')).toHaveText('That Was 2022')
    })

    test('Copy link copies the year\'s link', async ({ context, page }) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write'])
        await serveRecapApi(context, { status: ANONYMOUS, community: [COMMUNITY_2026] })
        await page.goto('/recap')
        await chooseCommunity(page)
        await reachSummary(page)

        await summary(page).getByRole('button', { name: 'Copy Link', exact: true }).click()
        await expect(summary(page).getByRole('button', { name: 'Link Copied', exact: true })).toBeVisible()
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://utbt.net/recap/2026')
    })

    test('a signed-in player with a Recap is offered theirs on a fallback', async ({ context, page }) => {
        const api = await serveRecapApi(context, { status: LIVE, players: [OWN], community: [COMMUNITY_2026], viewer: VIEWER })
        await page.goto(`/recap/2026/${HIDDEN.player.id}`)
        await reachSummary(page)

        await expect(summary(page).getByRole('button', { name: 'Log In to See Yours', exact: true })).toHaveCount(0)
        await summary(page).getByRole('link', { name: 'See Your Own Recap', exact: true }).click()
        await expect(page).toHaveURL(/\/recap\/2026$/)
        await expect.poll(() => api.callsTo('GET', `/recap/2026/${OWN.player.id}`).length, FIRST_LOAD).toBeGreaterThan(0)
    })

    test('a signed-in player without a Recap that year gets no button', async ({ context, page }) => {
        await serveRecapApi(context, { status: STRANGER_STATUS, community: [COMMUNITY_2026], viewer: STRANGER })
        await page.goto('/recap/2026')
        await reachSummary(page)

        await expect(summary(page).getByRole('button', { name: 'Copy Link', exact: true })).toBeVisible()
        await expect(summary(page).getByText(/^(See Your Own Recap|Log In to See Yours)$/i)).toHaveCount(0)
    })
})
