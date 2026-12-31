import { expect, test, type Locator, type Page } from '@playwright/test'
import type { DailyMapToday } from '../app/utils/dailyMapApi'
import { dailyMapFixture } from '../app/utils/fixtures/dailyMapFixtures'
import { displayMapName } from '../app/utils/format'
import { ROLE } from '../app/utils/roles'
import { horizontalOverflow } from './layout'
import { serveFixtureSet } from './mobile/fixtures/router'
import { syntheticId } from './mobile/fixtures/synthetic/people'
import { sessionRoutes, signedInStorage } from './mobile/fixtures/synthetic/session'
import type { FixtureReply } from './mobile/fixtures/types'

const VIEWER = { id: '101', alias: 'Alpha', flag: 'de' }
const DAY_MS = 86_400_000
const WARNING = 'Your streak of 12 days ends unless you cap this map before the next one starts.'
const STATES = ['todayLive', 'todayLiveNotDone', 'todayGoalReached', 'todayNoBonus', 'todayCancelled', 'todaySignedOut'] as const

type Answer = DailyMapToday | 'fails'

interface HomeOptions {
    signedIn?: boolean
    hold?: Promise<void>
}

async function openHome(page: Page, answer: Answer | (() => Answer), { signedIn = true, hold }: HomeOptions = {}) {
    const reply = typeof answer === 'function' ? answer : () => answer
    let asked = 0
    await page.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
    }, {
        'utbt:analyticsConsent:v1': 'denied',
        'utbt:seasonalNotice:v1': JSON.stringify('2026-01-01T00:00:00.000Z'),
        ...(signedIn ? signedInStorage(VIEWER) : {}),
    })
    await serveFixtureSet(page, signedIn ? 'home-signed-in' : 'home')
    if (signedIn) {
        for (const { path, reply: session } of sessionRoutes(ROLE.USER, VIEWER)) {
            await page.route(url => url.hostname === 'api.utbt.net' && url.pathname.replace(/\/$/, '') === path,
                route => route.fulfill({ json: (session as FixtureReply).json }))
        }
    }
    await page.route(/https:\/\/api\.utbt\.net\/v2\/daily-map\/today/, async route => {
        asked += 1
        await hold
        const today = reply()
        await (today === 'fails'
            ? route.fulfill({ status: 500, json: { success: false, error: 'down' } })
            : route.fulfill({ json: { success: true, data: today } })
        ).catch(() => undefined)
    })
    await page.goto('/')
    return { asked: () => asked }
}

function main(page: Page) {
    return page.getByRole('main')
}

function card(page: Page) {
    return main(page).locator('section', { has: page.getByRole('heading', { name: 'Map of the Day', level: 2, exact: true }) })
}

function firstSection(page: Page, signedIn = true) {
    return signedIn
        ? main(page).getByRole('heading', { name: 'Your Progress' })
        : main(page).getByRole('heading', { name: 'Your Favorite Servers' })
}

async function recordShifts(page: Page) {
    await page.addInitScript(() => {
        const moves: number[] = []
        Object.assign(window, { homeMoves: moves })
        let last: number | null = null
        const watch = () => {
            const rowUnderTheCard = document.querySelector('main .items-stretch')
            const top = rowUnderTheCard ? rowUnderTheCard.getBoundingClientRect().top + (document.querySelector('main')?.scrollTop ?? 0) : null
            if (top !== null && last !== null && Math.abs(top - last) > 1) moves.push(Math.round(top - last))
            if (top !== null && last === null) moves.push(0)
            last = top
            requestAnimationFrame(watch)
        }
        requestAnimationFrame(watch)
    })
    return () => page.evaluate(() => (window as unknown as { homeMoves: number[] }).homeMoves)
}

async function pullDown(page: Page) {
    const cdp = await page.context().newCDPSession(page)
    const start = Date.now() / 1000
    for (let step = 0; step <= 22; step += 1) {
        await cdp.send('Input.dispatchTouchEvent', {
            type: step === 0 ? 'touchStart' : 'touchMove',
            touchPoints: [{ x: 200, y: 100 + Math.min(step, 12) * 14 }],
            timestamp: start + step * 0.016,
        })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: start + 23 * 0.016 })
    await cdp.detach()
}

function withStreak(today: DailyMapToday, freezes: number): DailyMapToday {
    return { ...today, me: { ...dailyMapFixture('todayLiveNotDone').me!, streak: { current: 12, longest: 20, freezes } } }
}

test.describe('Map of the Day card on Home', () => {
    test('is the first content and shows the map, the countdown, the goal, the top 3 and the own line', async ({ page }) => {
        await openHome(page, dailyMapFixture('todayLive'))
        await expect(card(page).getByRole('heading', { name: 'Example', exact: true })).toBeVisible()
        await expect(firstSection(page)).toBeVisible()
        await expect(main(page).getByRole('heading').first()).toHaveText('Map of the Day')

        await expect(card(page)).toContainText(/Next map in (21h 00m|20h 59m) \d\ds/)
        await expect(card(page).getByRole('progressbar', { name: 'Shared goal' })).toHaveAttribute('aria-valuetext', '4 of 10 players')
        const places = card(page).getByRole('list', { name: 'Top 3' }).getByRole('listitem')
        await expect(places).toHaveCount(3)
        await expect(places.nth(0)).toContainText(/#1.*Alpha.*You.*Unverified.*44\.101/)
        await expect(places.nth(1)).toContainText(/#2.*\[TST\]-Charlie/)
        const own = card(page).getByRole('region', { name: 'Your status' })
        await expect(own).toContainText(/Capped.*Streak\s*12 days.*Freezes\s*1/)
        await expect(page.locator('body')).not.toContainText(/motd/i)
    })

    test('counts down every second', async ({ page }) => {
        await openHome(page, dailyMapFixture('todayLive'))
        const countdown = card(page).getByRole('timer')
        await expect(countdown).toHaveText(/^2[01]h \d\dm \d\ds$/)
        const first = await countdown.textContent()
        await expect(countdown).not.toHaveText(first!, { timeout: 3000 })
    })

    test('names the mapper on a line of their own, between the map and its numbers', async ({ page }) => {
        await openHome(page, dailyMapFixture('todayLive'))
        const top = async (locator: Locator) => (await locator.boundingBox())!
        const heading = await top(card(page).getByRole('heading', { name: 'Example', exact: true }))
        const mapper = await top(card(page).getByText(/^By\s*Mapper/))
        const numbers = await top(card(page).getByText('Difficulty', { exact: true }))
        expect(mapper.y).toBeGreaterThanOrEqual(heading.y + heading.height)
        expect(numbers.y).toBeGreaterThanOrEqual(mapper.y + mapper.height)
    })

    test('shows a mapper who is a player with their title and links to their profile', async ({ page }) => {
        const live = dailyMapFixture('todayLive')
        const mapper = syntheticId(201)
        await openHome(page, { ...live, day: { ...live.day!, map: { ...live.day!.map, author_id: mapper } } })
        const link = card(page).getByRole('region', { name: 'The map' }).getByRole('link', { name: /Mapper/ })
        await expect(link).toContainText('Test Walker')
        await expect(link).toHaveAttribute('href', `/players/${mapper}`)
    })

    test('shows a mapper who is not a player as plain text', async ({ page }) => {
        const live = dailyMapFixture('todayLive')
        await openHome(page, { ...live, day: { ...live.day!, map: { ...live.day!.map, author_id: null, author_title: null } } })
        await expect(card(page).getByText(/^By\s*Mapper$/)).toBeVisible()
        await expect(card(page).getByRole('link', { name: 'Mapper', exact: true })).toHaveCount(0)
    })

    for (const [width, side] of [[360, 96], [820, 272], [1280, 272], [1920, 272]]) {
        test(`shows the screenshot as a square at ${width} px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 })
            await openHome(page, dailyMapFixture('todayLive'))
            const picture = await card(page).getByRole('region', { name: 'The map' }).locator('> div > div').first().boundingBox()
            expect(picture).toMatchObject({ width: side, height: side })
        })
    }

    test('marks an unverified time only on the first place', async ({ page }) => {
        const live = dailyMapFixture('todayLive')
        await openHome(page, { ...live, top: live.top.map(row => ({ ...row, verified: false })) })
        const places = card(page).getByRole('list', { name: 'Top 3' }).getByRole('listitem')
        await expect(places.nth(0)).toContainText('Unverified')
        await expect(places.getByText('Unverified')).toHaveCount(1)
    })

    test('stands above every strip', async ({ page }) => {
        await openHome(page, dailyMapFixture('todayLive'))
        await expect(firstSection(page)).toBeVisible()
        const cardBox = await card(page).boundingBox()
        const mainBox = await main(page).boundingBox()
        expect(cardBox!.y - mainBox!.y).toBeLessThan(100)
    })

    test('opens the page', async ({ page }) => {
        await openHome(page, dailyMapFixture('todayLive'))
        await card(page).getByRole('link', { name: 'Full Leaderboard' }).click()
        await expect(page).toHaveURL(/\/map-of-the-day$/)
        await expect(main(page).getByRole('heading', { name: 'Map of the Day', level: 1 })).toBeVisible()
    })

    test('signed out it shows the map and the top 3 without an own line', async ({ page }) => {
        await openHome(page, dailyMapFixture('todaySignedOut'), { signedIn: false })
        await expect(card(page).getByRole('heading', { name: 'Example', exact: true })).toBeVisible()
        await expect(card(page).getByRole('list', { name: 'Top 3' }).getByRole('listitem')).toHaveCount(3)
        await expect(card(page).getByRole('region', { name: 'Your status' })).toHaveCount(0)
        await expect(card(page)).not.toContainText(/streak/i)
    })

    test('after a cancel it says when the next map comes', async ({ page }) => {
        await openHome(page, dailyMapFixture('todayCancelled'))
        await expect(card(page).getByRole('status')).toContainText(/was cancelled\.\s*Times set before that still count\.\s*The next map comes in (22h 00m|21h 59m) \d\ds/)
        await expect(card(page)).not.toContainText(WARNING)
    })

    for (const [name, answer, text] of [
        ['before the first map', dailyMapFixture('todayNone'), /The first Map of the Day is on its way\s*It starts in (22h 00m|21h 59m) \d\ds \(.*Dec 24/],
        ['on a day without a map', { ...dailyMapFixture('todayNone'), previous: dailyMapFixture('todayLive').previous }, /There is no Map of the Day right now\s*The next one starts in/],
    ] as const) {
        test(`${name} it counts down to the next one`, async ({ page }) => {
            await openHome(page, answer)
            await expect(card(page)).toContainText(text)
            await card(page).getByRole('link', { name: 'How It Works' }).click()
            await expect(main(page).getByRole('heading', { name: 'Map of the Day', level: 1 })).toBeVisible()
        })
    }

    for (const signedIn of [true, false]) {
        test(`comes ${signedIn ? 'first' : 'right below the sign-in strip'} ${signedIn ? 'signed in' : 'signed out'}`, async ({ page }) => {
            await openHome(page, dailyMapFixture(signedIn ? 'todayLive' : 'todaySignedOut'), { signedIn })
            await expect(card(page)).toBeVisible()
            await expect(firstSection(page, signedIn)).toBeVisible()
            const strip = main(page).getByText('Make UTBT yours')
            await expect(strip).toHaveCount(signedIn ? 0 : 1)
            const top = (await card(page).boundingBox())!.y
            if (!signedIn) expect((await strip.boundingBox())!.y).toBeLessThan(top)
            expect(top).toBeLessThan((await firstSection(page, signedIn).boundingBox())!.y)
        })
    }

    test('when the request fails there is no card and no gap', async ({ page }) => {
        await openHome(page, 'fails')
        await expect(firstSection(page)).toBeVisible()
        await expect(card(page)).toHaveCount(0)
        await expect(main(page).getByText('Map of the Day')).toHaveCount(0)
        const gap = await main(page).evaluate(shell => {
            const first = Array.from(shell.querySelectorAll('[class*="grid-cols"]')).find(node => node.getBoundingClientRect().height > 0)!
            return first.getBoundingClientRect().top - shell.getBoundingClientRect().top - parseFloat(getComputedStyle(shell).paddingTop)
        })
        expect(gap).toBeLessThan(60)
    })
})

test.describe('The warning about the streak', () => {
    const cases = [
        ['shows without a freeze on a day still to do', withStreak(dailyMapFixture('todayLiveNotDone'), 0), true],
        ['stays away with a freeze', withStreak(dailyMapFixture('todayLiveNotDone'), 1), false],
        ['stays away on a hard day', withStreak(dailyMapFixture('todayGoalReached'), 0), false],
        ['stays away on a cancelled day', withStreak(dailyMapFixture('todayCancelled'), 0), false],
    ] as const

    for (const [name, today, shown] of cases) {
        test(name, async ({ page }) => {
            await openHome(page, today)
            await expect(card(page).getByRole('region', { name: 'Your status' })).toContainText('Streak')
            await expect(card(page).getByText(WARNING)).toHaveCount(shown ? 1 : 0)
        })
    }
})

test.describe('Loading Home', () => {
    for (const name of [...STATES, 'todayNone', 'fails'] as const) {
        test(`nothing moves once Home is there: ${name}`, async ({ page }) => {
            const signedIn = name !== 'todaySignedOut'
            let release = () => {}
            const hold = new Promise<void>(resolve => { release = resolve })
            const moves = await recordShifts(page)
            const { asked } = await openHome(page, name === 'fails' ? name : dailyMapFixture(name), { signedIn, hold })
            await expect.poll(asked).toBeGreaterThan(0)
            await page.waitForTimeout(500)
            const before = asked()
            release()
            await expect(main(page).getByRole('heading', { name: 'Your Favorite Servers' })).toBeVisible()
            await expect(card(page)).toHaveCount(name === 'fails' ? 0 : 1)
            await page.waitForTimeout(700)
            expect(await moves()).toEqual([0])
            expect(asked()).toBe(before)
        })
    }

    test('a card that cannot be loaded leaves Home as it was', async ({ page }) => {
        await page.route(/home\/DailyMapCard\.tsx|assets\/DailyMapCard-/, route => route.abort())
        await openHome(page, dailyMapFixture('todayLive'))
        await expect(firstSection(page)).toBeVisible()
        await expect(card(page)).toHaveCount(0)
    })

    test('a revisit shows the cached card at once and asks again', async ({ page }) => {
        let release = () => {}
        let today = dailyMapFixture('todayLiveNotDone')
        const { asked } = await openHome(page, () => today)
        await expect(card(page)).toContainText('Not capped yet')
        await card(page).getByRole('link', { name: 'Full Leaderboard' }).click()
        await expect(main(page).getByRole('heading', { name: 'Map of the Day', level: 1 })).toBeVisible()
        const hold = new Promise<void>(resolve => { release = resolve })
        await page.route(/https:\/\/api\.utbt\.net\/v2\/daily-map\/today/, async route => { await hold; await route.fallback() })
        const before = asked()
        today = dailyMapFixture('todayLive')
        await page.goBack()
        await expect(card(page)).toContainText('Not capped yet')
        release()
        await expect(card(page).getByRole('region', { name: 'Your status' })).toContainText(/^Capped/)
        expect(asked()).toBeGreaterThan(before)
    })

    for (const name of ['todayLive', 'todayLiveNotDone', 'todayGoalReached', 'todaySignedOut'] as const) {
        test(`a return before the first answer shows the cached Home at once: ${name}`, async ({ page, isMobile }) => {
            const signedIn = name !== 'todaySignedOut'
            let release = () => {}
            const hold = new Promise<void>(resolve => { release = resolve })
            const summary = page.waitForResponse(/api\.utbt\.net\/v2\/summary\/$/)
            const { asked } = await openHome(page, dailyMapFixture(name), { signedIn, hold })
            await summary
            await expect.poll(asked).toBeGreaterThan(0)
            await expect(firstSection(page, signedIn)).toHaveCount(0)
            if (isMobile) await page.getByRole('button', { name: 'Open navigation' }).click()
            await page.getByRole('navigation').getByRole('link', { name: 'Maps', exact: true }).first().click()
            await expect(page).toHaveURL(/\/maps$/)
            await page.goBack()
            await expect(firstSection(page, signedIn)).toBeVisible()
            await expect(card(page)).toHaveCount(0)
            const rowUnderTheCard = main(page).locator('.items-stretch').first()
            const before = await rowUnderTheCard.boundingBox()
            release()
            await expect(card(page).getByRole('heading', { name: displayMapName(dailyMapFixture(name).day!.map.name), exact: true })).toBeVisible()
            expect(Math.abs((await rowUnderTheCard.boundingBox())!.y - before!.y)).toBeLessThanOrEqual(1)
        })
    }

    for (const name of ['todayLiveNotDone', 'todayGoalReached'] as const) {
        test(`a card without the rating question keeps no space for it: ${name}`, async ({ page }) => {
            await openHome(page, dailyMapFixture(name))
            await expect(firstSection(page)).toBeVisible()
            await expect(card(page).getByRole('region', { name: 'Your rating' })).toHaveCount(0)
            const spare = await card(page).evaluate(node => {
                const shown = node.getBoundingClientRect().height
                node.style.minHeight = '0'
                return shown - node.getBoundingClientRect().height
            })
            expect(spare).toBeLessThan(60)
        })
    }

    test('pulling to refresh asks again and keeps the card when that fails', async ({ page, hasTouch }) => {
        test.skip(!hasTouch, 'touch only')
        let answer: Answer = dailyMapFixture('todayLive')
        const { asked } = await openHome(page, () => answer)
        await expect(firstSection(page)).toBeVisible()
        const before = asked()
        answer = 'fails'
        await pullDown(page)
        await expect.poll(asked).toBe(before + 1)
        await expect(page.getByRole('progressbar', { name: 'Pull to refresh' })).toHaveCount(0)
        await expect(card(page).getByRole('heading', { name: 'Example', exact: true })).toBeVisible()
    })
})

test('every link on the card has a full tap target on touch', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'touch only')
    const live = dailyMapFixture('todayLive')
    const day = { ...live.day!, map: { ...live.day!.map, author_id: syntheticId(201) } }
    await openHome(page, { ...live, day, top: live.top.map(row => ({ ...row, user_id: syntheticId(Number(row.user_id)) })) })
    await expect(firstSection(page)).toBeVisible()
    const links = await card(page).getByRole('link').or(card(page).getByRole('button')).all()
    expect(links.length).toBeGreaterThanOrEqual(9)
    for (const link of links) {
        const box = await link.boundingBox()
        expect(box!.height, await link.innerText()).toBeGreaterThanOrEqual(44)
    }
    await card(page).screenshot({ path: test.info().outputPath('card-links.png') })
})

test('the new day replaces the old one without a click', async ({ page }) => {
    const live = dailyMapFixture('todayLive')
    const end = Date.parse(live.next_starts_at)
    await page.clock.install({ time: end - 30_000 })
    let today: DailyMapToday = { ...live, server_now: new Date(end - 30_000).toISOString() }
    const { asked } = await openHome(page, () => today)
    await expect(card(page).getByRole('heading', { name: 'Example', exact: true })).toBeVisible()
    const before = asked()
    today = {
        ...live,
        server_now: new Date(end + 4000).toISOString(),
        next_starts_at: new Date(end + DAY_MS).toISOString(),
        day: { ...live.day!, map: { ...live.day!.map, name: 'CTF-BT-ExampleNext' } },
        top: [],
    }
    await page.clock.runFor(30_500)
    await page.clock.runFor(2_000)
    await expect(card(page).getByRole('heading', { name: 'ExampleNext', exact: true })).toBeVisible()
    await expect(card(page)).toContainText('Nobody has capped it yet. Be the first!')
    expect(asked()).toBe(before + 1)
})

for (const name of STATES) {
    test(`fits a 360 px phone: ${name}`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 780 })
        await openHome(page, dailyMapFixture(name), { signedIn: name !== 'todaySignedOut' })
        await expect(firstSection(page, name !== 'todaySignedOut')).toBeVisible()
        expect(await horizontalOverflow(page)).toBe(0)
        for (const alias of await card(page).getByRole('list', { name: 'Top 3' }).locator('.truncate').all()) {
            expect(await alias.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(0)
        }
        await card(page).screenshot({ path: test.info().outputPath('card-360.png') })
        await page.setViewportSize({ width: 1440, height: 900 })
        await card(page).screenshot({ path: test.info().outputPath('card-1440.png') })
    })
}
