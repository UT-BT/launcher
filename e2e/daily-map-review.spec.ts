import { expect, test, type Page } from '@playwright/test'
import type { DailyMapToday } from '../app/utils/dailyMapApi'
import { dailyMapFixture } from '../app/utils/fixtures/dailyMapFixtures'
import { ROLE } from '../app/utils/roles'
import { horizontalOverflow } from './layout'
import { serveFixtureSet } from './mobile/fixtures/router'
import { sessionRoutes, signedInStorage } from './mobile/fixtures/synthetic/session'
import { ok, type FixtureReply } from './mobile/fixtures/types'

const VIEWER = { id: '101', alias: 'Alpha', flag: 'de' }
const LIVE = dailyMapFixture('todayLive')
const LAST_THRESHOLD = 2000

const CRITIC_TIERS = [
    { level: 1, threshold: 50, name: 'First Title' },
    { level: 2, threshold: 250, name: 'Second Title' },
    { level: 3, threshold: LAST_THRESHOLD, name: 'Last Title' },
].map(({ level, threshold, name }) => ({
    level,
    threshold,
    grants_title_id: level,
    title: { id: level, name, rarity: level, color_r: 60, color_g: 160, color_b: 220 },
}))

const DEFINITIONS = {
    achievements: [{
        code: 'map_critic', name: 'Map Critic', description: '', metric: 'map_review_count', icon: 'Star',
        goal: 'Write {n} map reviews', category: 'general', event: null, tiers: CRITIC_TIERS,
    }],
}

function criticProgress(reviews: number) {
    const reached = CRITIC_TIERS.filter(({ threshold }) => threshold <= reviews).length
    const next = CRITIC_TIERS[reached]
    return {
        items: [{
            code: 'map_critic', current_value: reviews, current_tier: reached - 1, current_level: reached,
            next_threshold: next?.threshold ?? null, max_threshold: LAST_THRESHOLD, percent_to_next: 50,
            unlocked: reached > 0, maxed: !next, unlocked_tiers: [],
        }],
    }
}

interface Options {
    today?: DailyMapToday
    achievements?: () => FixtureReply
    submit?: () => FixtureReply
}

async function open(page: Page, { today = LIVE, achievements = () => ok(criticProgress(247)), submit = () => ok({}) }: Options = {}) {
    const submitted: string[] = []
    let todayRequests = 0
    await page.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
    }, { 'utbt:analyticsConsent:v1': 'denied', ...(today.me ? signedInStorage(VIEWER) : {}) })
    await serveFixtureSet(page, 'daily-map')
    const session = today.me ? sessionRoutes(ROLE.USER, VIEWER) : []
    await page.route(url => url.hostname === 'api.utbt.net', async route => {
        const path = decodeURIComponent(new URL(route.request().url()).pathname).replace(/\/$/, '')
        const answer = ({ status = 200, json }: FixtureReply) => route.fulfill({ status, json })
        const known = session.find(entry => entry.path === path)
        if (known) return answer(known.reply as FixtureReply)
        if (path === '/v2/daily-map/today') {
            todayRequests += 1
            return answer(ok(today))
        }
        if (path === '/v2/achievements/definitions') return answer(ok(DEFINITIONS))
        if (path === '/v2/achievements/me') return answer(achievements())
        if (path.startsWith('/map_reviews')) return answer(ok([]))
        if (path === '/v2/summary/map_reviews') {
            submitted.push((route.request().postDataJSON() as { map_name: string }).map_name)
            return answer(submit())
        }
        return route.fallback()
    })
    await page.goto('/map-of-the-day')
    await expect(page.getByRole('main').getByRole('region', { name: 'The map' })).toBeVisible()
    return { submitted, todayRequests: () => todayRequests }
}

function prompt(page: Page) {
    return page.getByRole('main').getByRole('region', { name: 'Your rating' })
}

function reviewWindow(page: Page, title: string) {
    return page.locator('[data-modal-backdrop]').filter({ has: page.getByRole('heading', { name: title, exact: true }) })
}

function rateButton(page: Page) {
    return prompt(page).getByRole('button', { name: 'Rate this map' })
}

test('asks a player who has capped the map and names the next title', async ({ page, isMobile }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await open(page)
    await expect(prompt(page)).toContainText('How did you like Example?')
    await expect(prompt(page)).toContainText('3 more reviews to the next title: Second Title')
    await expect(prompt(page)).not.toContainText(/point|freeze/i)
    await expect(page.locator('[data-modal-backdrop]')).toHaveCount(0)
    expect(await horizontalOverflow(page)).toBe(0)
    if (isMobile) expect((await rateButton(page).boundingBox())!.height).toBeGreaterThanOrEqual(44)
})

for (const [name, achievements] of [
    ['at the last level', ok(criticProgress(LAST_THRESHOLD))],
    ['when the progress cannot be loaded', { status: 500, json: { success: false, error: 'down' } }],
] as const) {
    test(`shows only the question ${name}`, async ({ page }) => {
        const loaded = page.waitForResponse(/\/v2\/achievements\/me/)
        await open(page, { achievements: () => achievements })
        await loaded
        await expect(prompt(page)).toContainText('How did you like Example?')
        await expect(prompt(page)).not.toContainText(/next title/i)
    })
}

test('counts again when the page loads today again', async ({ page }) => {
    const lastSecond = Date.parse(LIVE.next_starts_at) - 1000
    await page.clock.install({ time: lastSecond })
    let reviews = 247
    await open(page, {
        today: { ...LIVE, server_now: new Date(lastSecond).toISOString() },
        achievements: () => ok(criticProgress(reviews)),
    })
    await expect(prompt(page)).toContainText('3 more reviews to the next title: Second Title')
    reviews = 249
    await page.clock.runFor(3_000)
    await page.clock.runFor(8_000)
    await expect(prompt(page)).toContainText('1 more review to the next title: Second Title')
})

for (const [name, today] of [
    ['has not capped the map', dailyMapFixture('todayLiveNotDone')],
    ['has rated the map', { ...LIVE, me: { ...LIVE.me!, reviewed: true } }],
    ['is signed out', dailyMapFixture('todaySignedOut')],
] as const) {
    test(`does not ask a player who ${name}`, async ({ page }) => {
        await open(page, { today })
        await expect(page.getByRole('main')).toContainText('Leaderboard')
        await expect(prompt(page)).toHaveCount(0)
    })
}

test('after a review the question is gone and stays gone, also when an older answer comes back', async ({ page }) => {
    const { submitted, todayRequests } = await open(page)
    await rateButton(page).click()
    const review = reviewWindow(page, 'Example')
    await review.getByRole('button', { name: 'Submit Review' }).click()

    const published = reviewWindow(page, 'Review Published')
    await expect(published).toContainText('Your review for Example has been published.')
    await expect(page.getByLabel('Your rating')).toHaveCount(0)
    expect(submitted).toEqual(['CTF-BT-Example'])
    await published.getByText('Close', { exact: true }).click()
    await expect(page.locator('[data-modal-backdrop]')).toHaveCount(0)

    const before = todayRequests()
    await page.getByRole('main').getByRole('link', { name: 'Example', exact: true }).first().click()
    await expect(page).toHaveURL(/\/maps\//)
    await page.goBack()
    await expect(page.getByRole('main').getByRole('region', { name: 'Your status' })).toBeVisible()
    await expect.poll(todayRequests).toBeGreaterThan(before)
    await expect(prompt(page)).toHaveCount(0)
})

test('a closed or failed review leaves the question', async ({ page }) => {
    await open(page, { submit: () => ({ status: 500, json: { success: false, error: 'down' } }) })
    await rateButton(page).click()
    const review = reviewWindow(page, 'Example')
    await review.getByRole('button', { name: 'Submit Review' }).click()
    await expect(review).toContainText('Failed to submit review.')
    await page.keyboard.press('Escape')
    await expect(page.locator('[data-modal-backdrop]')).toHaveCount(0)
    await expect(rateButton(page)).toBeVisible()
})
