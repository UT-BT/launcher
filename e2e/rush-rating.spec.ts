import { expect, test, type Locator, type Page } from '@playwright/test'
import type { RushPeriodState, RushRatings, RushWinners } from '../app/utils/api'
import { rushPeriodError, rushRatingFixture } from '../app/utils/fixtures/rushRatingFixtures'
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

async function openSignedIn(page: Page, reply: RatingsReply = signedInReply, path = '/rush-rating') {
    await page.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
    }, { 'utbt:analyticsConsent:v1': 'denied', ...signedInStorage(VIEWER) })
    await serveFixtureSet(page, 'rush-rating')
    for (const { path, reply } of sessionRoutes(ROLE.USER, VIEWER)) {
        await page.route(url => url.hostname === 'api.utbt.net' && url.pathname.replace(/\/$/, '') === path,
            route => route.fulfill({ json: (reply as FixtureReply).json }))
    }
    await answerRatings(page, reply)
    await page.goto(path)
}

function main(page: Page) {
    return page.getByRole('main')
}

function player(page: Page, alias: string) {
    return main(page).getByText(alias, { exact: true }).and(main(page).locator(':not([aria-label="Title races"] *)'))
}

function podium(section: Locator) {
    return section.getByRole('list', { name: /^Top \d/ })
}

function ranking(page: Page) {
    return main(page).getByRole('list', { name: 'Rush Rating ranking', exact: true }).or(main(page).getByRole('table')).filter({ visible: true })
}

function tab(page: Page, name: string) {
    return main(page).getByRole('navigation', { name: 'Rush tabs' }).getByRole('link', { name, exact: true })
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

test.describe('Rush page', () => {
    test('opens from the sidebar, first under Leaderboards', async ({ page, isMobile }) => {
        await open(page, '/news')
        if (isMobile) await page.getByRole('button', { name: 'Open navigation' }).click()
        await page.getByRole('navigation').getByRole('link', { name: 'Rush', exact: true }).click()
        await expect(main(page).getByRole('heading', { name: 'Rush', exact: true, level: 1 })).toBeVisible()
        await expectTab(page, TABS[0])
        await expect(page).toHaveTitle('Rush — UTBT.net')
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
        await expect(main(page).getByRole('heading', { name: 'Current holders' })).toBeVisible()
        await page.goto('/rush-rating?tab=nonsense')
        await expect(tab(page, 'Overall')).toHaveAttribute('aria-current', 'page')
        await expect(player(page, 'Alpha')).toBeVisible()
    })
})

test.describe('Overall ranking', () => {
    test('shows rank, player, rating and maps, with the rules and the last update on the page', async ({ page }) => {
        await open(page)
        await expect(player(page, 'Alpha')).toBeVisible()
        const steps = podium(main(page)).getByRole('listitem')
        await expect(steps).toHaveCount(3)
        await expect(steps.nth(0)).toContainText(/Place 1.*Alpha\s*19,324\s*Rush Rating\s*214 1st places\s*410 top 3\s*Up 1\s*in 30 days/)
        await expect(ranking(page)).toContainText(/#4\s*(Up 2)?\s*Delta_7.*16,566/)
        await expect(ranking(page)).not.toContainText('Alpha')
        await expect(main(page)).toContainText('Updated 1h ago')

        await main(page).getByText('How Rush Rating works').click()
        for (const rule of ['Maps with more players pay more.', 'Points halve every year.', 'Best 250 maps']) {
            await expect(main(page).getByText(rule)).toBeVisible()
        }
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
        await expect(ranking(page).getByText('#2', { exact: true })).toBeVisible()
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
        await expect(own).toContainText(new RegExp(`#137.*${VIEWER.alias}\\s*You`))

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

test('nothing scrolls sideways at 360 px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await openSignedIn(page)
    await expect(main(page).getByRole('region', { name: 'Your place' })).toBeVisible()
    await expect(main(page).getByRole('list', { name: 'Rush Rating ranking', exact: true })).toBeVisible()

    for (const [name] of TABS) {
        await tab(page, name).click()
        await expect(tab(page, name)).toHaveAttribute('aria-current', 'page')
        expect(await horizontalOverflow(page), name).toBeLessThanOrEqual(1)
        const tabs = main(page).getByRole('navigation', { name: 'Rush tabs' })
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

const PERIODS_URL = /https:\/\/api\.utbt\.net\/v2\/rush\/periods\//
const WINNERS_URL = /https:\/\/api\.utbt\.net\/v2\/rush\/winners/
const MARCH_2027 = new Date('2027-03-15T12:00:00Z')
const DOWN: FixtureReply = { status: 500, json: { success: false, error: 'down' } }
const MISSING: FixtureReply = { status: rushPeriodError('rush_period_not_found').status, json: rushPeriodError('rush_period_not_found').body }

interface PeriodRequest {
    key: string
    rising: boolean
    params: URLSearchParams
}

type PeriodReply = (request: PeriodRequest) => FixtureReply | Promise<FixtureReply>

function periodBody({ key, rising, params }: PeriodRequest, state: RushPeriodState = 'open', me = false) {
    const month = key.includes('-')
    const [year, monthNumber = 1] = key.split('-').map(Number)
    const ends = month ? Date.UTC(year, monthNumber) : Date.UTC(year + 1, 0)
    const body = rising
        ? rushRatingFixture('periodMonthRising')
        : rushRatingFixture(!month ? 'periodYearOpen' : state === 'open' ? 'periodMonthOpen' : 'periodMonthFinal')
    const search = params.get('search')?.toLowerCase() ?? ''
    const found = body.rows.filter(row => (row.alias ?? '').toLowerCase().includes(search))
    const offset = Number(params.get('offset') ?? 0)
    return {
        ...body,
        key,
        state,
        ends_at: new Date(ends).toISOString(),
        awards_at: new Date(ends + 86_400_000).toISOString(),
        total: found.length,
        rows: found.slice(offset, offset + Number(params.get('limit') ?? 50)),
        me: me ? { ...body.rows[body.rows.length - 1], user_id: VIEWER.id, alias: VIEWER.alias } : null,
    }
}

function resolved(key: string) {
    return key === 'current-month' ? '2027-03' : key === 'current-year' ? '2027' : key
}

const inMarch = (request: PeriodRequest, me = false) => {
    const key = resolved(request.key)
    if (key > '2027-03') return MISSING
    return ok(periodBody({ ...request, key }, key === '2027-03' || key === '2027' ? 'open' : 'final', me))
}

async function answerPeriods(page: Page, reply: PeriodReply = inMarch): Promise<PeriodRequest[]> {
    const requests: PeriodRequest[] = []
    await page.route(PERIODS_URL, async route => {
        const { pathname, searchParams } = new URL(route.request().url())
        const request = { key: pathname.split('/').at(-1)!, rising: searchParams.get('race') === 'rising', params: searchParams }
        requests.push(request)
        const { status = 200, json } = await reply(request)
        await route.fulfill({ status, json }).catch(() => undefined)
    })
    return requests
}

const CLOSED_WINNERS: RushWinners['periods'][number]['winners'] = [
    { kind: 'month', user_id: '101', alias: 'Alpha', active_title: null, value: 1926.4, maps_counted: 15 },
    { kind: 'rising', user_id: '102', alias: 'Bravo', active_title: null, value: 512.6, maps_counted: null },
]
const AWARDED: RushWinners = {
    holders: [], provisional: [], total: 2, periods: ['2027-02', '2027-01'].map(key => ({ key, kind: 'month', winners: CLOSED_WINNERS })),
}
const WAITING: RushWinners = {
    holders: [], provisional: CLOSED_WINNERS.map(winner => ({ ...winner, period: '2027-02' })), total: 0, periods: [],
}

async function openPeriods(page: Page, path: string, reply?: PeriodReply, winners = AWARDED) {
    await page.clock.setFixedTime(MARCH_2027)
    await page.addInitScript(() => localStorage.setItem('utbt:analyticsConsent:v1', 'denied'))
    await serveFixtureSet(page, 'rush-rating')
    await page.route(WINNERS_URL, route => route.fulfill({ json: ok(winners).json }))
    const requests = await answerPeriods(page, reply)
    await page.goto(path)
    return requests
}

function race(page: Page, name: 'Rusher of the Month' | 'Rising Rusher of the Month' | 'Rusher of the Year') {
    return main(page).getByRole('region', { name, exact: true })
}

function shownPeriod(page: Page) {
    return main(page).getByRole('group', { name: /^Choose a/ }).getByRole('heading')
}

function step(page: Page, name: string) {
    return main(page).getByRole('link', { name, exact: true })
}

test.describe('This Month and This Year', () => {
    test.use({ timezoneId: 'America/New_York' })

    test('an open month shows both races, what wins them and when it ends', async ({ page }) => {
        await openPeriods(page, '/rush-rating?tab=month')
        const score = race(page, 'Rusher of the Month')
        const rising = race(page, 'Rising Rusher of the Month')
        await expect(shownPeriod(page)).toHaveText('March 2027')
        await expect(score).toContainText('Best 15 maps with a time set in the month')
        await expect(podium(score)).toContainText(/Place 1.*Alpha\s*1,660\s*Rating\s*15\/15/)
        await expect(rising).toContainText('Most rating gained. The Rusher of the Month sits out.')
        await expect(podium(rising)).toContainText(/Place 1.*Bravo\s*\+513\s*Rating gained\s*18,077 → 18,590/)
        await expect(main(page)).toContainText(/16 days left\s*Ends Mar 31, 2027, 8:00\sPM EDT/)
        for (const section of [score, rising]) await expect(section).not.toContainText(/winner|Provisional/i)
    })

    test('an open year counts out of 250', async ({ page }) => {
        await openPeriods(page, '/rush-rating?tab=year')
        const year = race(page, 'Rusher of the Year')
        await expect(shownPeriod(page)).toHaveText('2027')
        await expect(year).toContainText(/Place 1.*Alpha\s*3,366\s*Rating\s*63\/250/)
        await expect(main(page)).toContainText(/291 days left\s*Ends Dec 31, 2027, 7:00\sPM EST/)
        await expect(main(page)).not.toContainText('Rising')
    })

    test('a provisional month names the likely winners and when the titles are awarded', async ({ page }) => {
        await openPeriods(page, '/rush-rating?tab=month&period=2027-02', request => ok(periodBody(request, 'provisional')), WAITING)
        await expect(race(page, 'Rusher of the Month')).toContainText(/Provisional\s*Likely winner\s*Alpha\s*1,926/)
        await expect(race(page, 'Rising Rusher of the Month')).toContainText(/Provisional\s*Likely winner\s*Bravo\s*\+513/)
        await expect(race(page, 'Rusher of the Month')).toContainText(/The title is awarded on Mar 1, 2027, 7:00\sPM EST\./)
    })

    test('a final month names the winners, on every page and during a search', async ({ page }) => {
        await openPeriods(page, '/rush-rating?tab=month&period=2027-02')
        const score = race(page, 'Rusher of the Month')
        const winner = /Winner\s*Alpha\s*1,926\s*Rating/
        await expect(score).toContainText(winner)
        await expect(score).not.toContainText('Provisional')
        await score.getByRole('button', { name: 'Next ›' }).filter({ visible: true }).click()
        await expect(score.getByText('#11', { exact: true })).toBeVisible()
        await expect(score).toContainText(winner)
        await search(page).fill('bravo')
        await expect(score.getByText('#2', { exact: true })).toBeVisible()
        await expect(score).toContainText(winner)
    })

    test('a winner who is missing from the ranking is still named', async ({ page }) => {
        await openPeriods(page, '/rush-rating?tab=month&period=2027-02', request => {
            const body = periodBody(request, 'final')
            return ok({ ...body, rows: body.rows.slice(1) })
        })
        const score = race(page, 'Rusher of the Month')
        await expect(score.getByText('Place 2', { exact: true })).toBeAttached()
        await expect(score.getByText('Place 1', { exact: true })).toHaveCount(0)
        await expect(score).toContainText(/Winner\s*Alpha\s*1,926\s*Rating/)
    })

    test('a provisional month without scores promises no award', async ({ page }) => {
        await openPeriods(page, '/rush-rating?tab=month&period=2027-02', request => (
            ok({ ...periodBody(request, 'provisional'), total: 0, rows: [] })
        ), rushRatingFixture('winnersEmpty'))
        await expect(race(page, 'Rusher of the Month')).toContainText('No likely winner')
        await expect(main(page)).not.toContainText('is awarded on')
    })

    test('an empty month says so while it runs and after it closed', async ({ page }) => {
        await openPeriods(page, '/rush-rating?tab=month', request => {
            const state = request.key === 'current-month' ? 'open' : 'final'
            return ok({ ...periodBody({ ...request, key: resolved(request.key) }, state), total: 0, rows: [] })
        }, rushRatingFixture('winnersEmpty'))
        await expect(race(page, 'Rusher of the Month')).toContainText('Nobody has a rating yet.')
        await expect(race(page, 'Rising Rusher of the Month')).toContainText('Nobody has gained rating yet.')
        await step(page, 'Earlier month').click()
        await expect(race(page, 'Rusher of the Month')).toContainText('Nobody won this title.')
        await expect(race(page, 'Rusher of the Month')).toContainText('Nobody had a rating in this period.')
        await expect(race(page, 'Rising Rusher of the Month')).toContainText('Nobody gained rating in this period.')
    })
})

test.describe('The provisional result on the 1st', () => {
    const NEW_YEAR = new Date('2028-01-01T10:00:00Z')
    const [MONTH_WINNER, RISING_WINNER] = CLOSED_WINNERS
    const NEW_YEAR_WAITING: RushWinners = {
        ...WAITING,
        provisional: [
            { ...RISING_WINNER, period: '2027-12' },
            { ...MONTH_WINNER, period: '2027-12' },
            { ...MONTH_WINNER, kind: 'year', user_id: '104', alias: 'Delta', value: 21874.9, maps_counted: 250, period: '2027' },
        ],
    }

    const onNewYear: PeriodReply = request => {
        const key = request.key === 'current-month' ? '2028-01' : request.key === 'current-year' ? '2028' : request.key
        return ok(periodBody({ ...request, key }, key.startsWith('2028') ? 'open' : 'provisional'))
    }

    async function openOnNewYear(page: Page, path: string, { reply = onNewYear, winners = ok(NEW_YEAR_WAITING) }: { reply?: PeriodReply; winners?: FixtureReply } = {}) {
        await openPeriods(page, 'about:blank', reply)
        await page.clock.setFixedTime(NEW_YEAR)
        await page.route(WINNERS_URL, route => route.fulfill({ status: winners.status ?? 200, json: winners.json }))
        const read = page.waitForResponse(WINNERS_URL)
        await page.goto(path)
        await read
    }

    function line(page: Page) {
        return main(page).getByRole('region', { name: /^Provisional result of/ })
    }

    for (const width of [360, 1280]) {
        test(`the running month names the likely winner of the month before and links to it, at ${width} px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 })
            await openOnNewYear(page, '/rush-rating?tab=month')
            await expect(shownPeriod(page)).toHaveText('January 2028')
            await expect(line(page)).toHaveCount(1)
            await expect(line(page)).toContainText(/Provisional\s*Likely winner of December 2027\s*Alpha/)
            await expect(line(page)).not.toContainText('Bravo')
            const lineBox = (await line(page).boundingBox())!
            const raceBox = (await race(page, 'Rusher of the Month').boundingBox())!
            expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(raceBox.y)
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
            expect(await line(page).evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(0)

            await line(page).getByRole('link', { name: 'See December 2027' }).click()
            await expect(shownPeriod(page)).toHaveText('December 2027')
            expect(address(page)).toBe('/rush-rating?tab=month&period=2027-12')
            await expect(race(page, 'Rusher of the Month')).toContainText(/Provisional\s*Likely winner\s*Alpha/)
            await expect(line(page)).toHaveCount(0)
        })
    }

    test('it shows for the running month under its own address too', async ({ page }) => {
        await openOnNewYear(page, '/rush-rating?tab=month&period=2028-01')
        await expect(line(page)).toContainText(/Likely winner of December 2027\s*Alpha/)
    })

    test('a return to the running month shows it without waiting', async ({ page }) => {
        await openOnNewYear(page, '/rush-rating?tab=month')
        await expect(line(page)).toContainText('December 2027')
        const tabs = page.getByRole('navigation', { name: 'Rush tabs' })
        await tabs.getByRole('link', { name: 'This Year' }).click()
        await expect(line(page)).toContainText('Likely winner of 2027')
        await page.route(WINNERS_URL, () => undefined)
        await tabs.getByRole('link', { name: 'This Month' }).click()
        await expect(line(page)).toContainText('Likely winner of December 2027')
    })

    test('the running year does the same for the year before', async ({ page }) => {
        await openOnNewYear(page, '/rush-rating?tab=year')
        await expect(line(page)).toContainText(/Provisional\s*Likely winner of 2027\s*Delta/)
        await line(page).getByRole('link', { name: 'See 2027' }).click()
        await expect(shownPeriod(page)).toHaveText('2027')
        expect(address(page)).toBe('/rush-rating?tab=year&period=2027')
    })

    for (const [name, options] of [
        ['on another day', { winners: ok(AWARDED) }],
        ['once the period is final', { reply: (request: PeriodRequest) => request.key === '2027-12' ? ok(periodBody(request, 'final')) : onNewYear(request) }],
        ['with only a likely Rising Rusher', { winners: ok({ ...NEW_YEAR_WAITING, provisional: NEW_YEAR_WAITING.provisional.slice(0, 1) }) }],
        ['when the winners cannot be read', { winners: DOWN }],
    ] as const) {
        test(`shows nothing and keeps no space ${name}`, async ({ page }) => {
            await openOnNewYear(page, '/rush-rating?tab=month', options)
            await expect(podium(race(page, 'Rusher of the Month'))).toBeVisible()
            await page.waitForTimeout(500)
            await expect(line(page)).toHaveCount(0)
            await expect(main(page).getByRole('alert')).toHaveCount(0)
            const steps = (await main(page).getByRole('group', { name: 'Choose a month' }).locator('xpath=..').boundingBox())!
            const toolbar = (await search(page).boundingBox())!
            expect(toolbar.y - steps.y - steps.height).toBeLessThanOrEqual(17)
        })
    }
})

test.describe('Stepping between periods', () => {
    test('goes back to January 2027 and forward again, each month with its own address', async ({ page }) => {
        const requests = await openPeriods(page, '/rush-rating?tab=month')
        await expect(shownPeriod(page)).toHaveText('March 2027')
        await expect(step(page, 'Later month')).toHaveCount(0)

        await step(page, 'Earlier month').click()
        await expect(shownPeriod(page)).toHaveText('February 2027')
        expect(address(page)).toBe('/rush-rating?tab=month&period=2027-02')
        await expect(race(page, 'Rusher of the Month')).toContainText('Winner')

        await step(page, 'Earlier month').click()
        await expect(shownPeriod(page)).toHaveText('January 2027')
        await expect(step(page, 'Earlier month')).toHaveCount(0)

        await page.goBack()
        await expect(shownPeriod(page)).toHaveText('February 2027')
        await step(page, 'Later month').click()
        await expect(shownPeriod(page)).toHaveText('March 2027')
        expect(address(page)).toBe('/rush-rating?tab=month')
        await expect(main(page)).toContainText('days left')
        expect(requests.filter(({ key }) => key.startsWith('2026'))).toEqual([])
    })

    test('a pasted address opens its month or year, and the tab returns to the running one', async ({ page }) => {
        await openPeriods(page, '/rush-rating?tab=month&period=2027-01')
        await expect(shownPeriod(page)).toHaveText('January 2027')
        await expect(race(page, 'Rusher of the Month')).toContainText('Winner')
        await expect(tab(page, 'This Month')).toHaveAttribute('aria-current', 'page')
        await tab(page, 'This Month').click()
        await expect(shownPeriod(page)).toHaveText('March 2027')
        await page.goto('/rush-rating?tab=year&period=2027')
        await expect(shownPeriod(page)).toHaveText('2027')
        await expect(step(page, 'Earlier year')).toHaveCount(0)
        await expect(step(page, 'Later year')).toHaveCount(0)
    })

    for (const path of ['tab=month&period=2026-12', 'tab=year&period=2026', 'tab=month&period=nonsense', 'tab=month&period=2027']) {
        test(`refuses ${path} without asking for it`, async ({ page }) => {
            const requests = await openPeriods(page, `/rush-rating?${path}`)
            const alert = main(page).getByRole('alert')
            await expect(alert).toContainText(/There is no ranking for this (month|year)\. The first one is (January )?2027\./)
            await expect(main(page)).not.toContainText('2026')
            expect(requests).toEqual([])
            await alert.getByRole('link').click()
            await expect(shownPeriod(page)).toHaveText(path.startsWith('tab=year') ? '2027' : 'March 2027')
        })
    }

    test('a period that has not started shows one error', async ({ page }) => {
        await openPeriods(page, '/rush-rating?tab=month&period=2099-01')
        await expect(main(page).getByRole('alert')).toHaveText(/There is no ranking for this month\./)
        await expect(main(page).getByRole('region')).toHaveCount(0)
    })
})

test.describe('Two races on one tab', () => {
    test('share one search, and page and fail on their own', async ({ page }) => {
        let failing = false
        await openPeriods(page, '/rush-rating?tab=month', request => request.rising && failing ? DOWN : inMarch(request))
        const score = race(page, 'Rusher of the Month')
        const rising = race(page, 'Rising Rusher of the Month')
        await expect(podium(rising)).toBeVisible()

        await score.getByRole('button', { name: 'Next ›' }).filter({ visible: true }).click()
        await expect(score.getByText('#11', { exact: true })).toBeVisible()
        await expect(podium(rising)).toBeVisible()

        await expect(search(page)).toHaveCount(1)
        await search(page).fill('oscar')
        await expect(rising.getByText('#1', { exact: true })).toHaveCount(0)
        await expect(rising.getByText('#2', { exact: true })).toBeVisible()
        await expect(podium(rising)).toHaveCount(0)
        await expect(score.getByText('#11', { exact: true })).toHaveCount(0)
        await expect(podium(score)).toHaveCount(0)

        failing = true
        await main(page).getByRole('button', { name: 'Clear search' }).click()
        await expect(rising.getByRole('alert')).toContainText('The ranking could not be loaded.')
        await expect(podium(score)).toBeVisible()
        await expect(score.getByRole('alert')).toHaveCount(0)
        failing = false
        await rising.getByRole('button', { name: 'Try again' }).click()
        await expect(podium(rising)).toBeVisible()
    })

    test('a page refresh reloads both', async ({ page, isMobile }) => {
        test.skip(!isMobile, 'the website offers its refresh on touch only')
        const requests = await openPeriods(page, '/rush-rating?tab=month')
        await expect(podium(race(page, 'Rusher of the Month'))).toBeVisible()
        await expect(podium(race(page, 'Rising Rusher of the Month'))).toBeVisible()
        const before = requests.length
        await pullDown(page)
        await expect.poll(() => requests.slice(before).map(({ rising }) => rising).sort()).toEqual([false, true])
    })

    test('the own row stays in both races and leaves with the period', async ({ page }) => {
        await page.clock.setFixedTime(MARCH_2027)
        let release = () => {}
        const held = new Promise<void>(resolve => { release = resolve })
        await openSignedIn(page, signedInReply, '/rush-rating?tab=winners')
        await answerPeriods(page, async request => {
            if (request.key === '2027-02') await held
            return inMarch(request, request.key !== '2027-02')
        })
        await tab(page, 'This Month').click()
        for (const name of ['Rusher of the Month', 'Rising Rusher of the Month'] as const) {
            await expect(race(page, name).getByRole('region', { name: 'Your place' })).toContainText(VIEWER.alias)
        }
        await step(page, 'Earlier month').click()
        await expect(shownPeriod(page)).toHaveText('February 2027')
        await expect(main(page).getByRole('region', { name: 'Your place' })).toHaveCount(0)
        await expect(player(page, 'Alpha')).toHaveCount(0)
        release()
        await expect(player(page, 'Alpha').first()).toBeVisible()
    })
})

for (const width of [1288, 1440, 1920]) {
    test(`both races line up row by row at ${width} px`, async ({ page, isMobile }) => {
        test.skip(isMobile, 'one race below the other')
        await page.setViewportSize({ width, height: 900 })
        await page.clock.setFixedTime(MARCH_2027)
        await openSignedIn(page, signedInReply, '/rush-rating?tab=winners')
        await answerPeriods(page, request => {
            const body = periodBody({ ...request, key: '2027-03' }, 'open', !request.rising)
            return ok(request.rising ? body : { ...body, rows: body.rows.map((row, index) => ({ ...row, bonus: index === 0 ? 100 : 0 })) })
        })
        await tab(page, 'This Month').click()

        const races = (['Rusher of the Month', 'Rising Rusher of the Month'] as const).map(name => race(page, name))
        const rows = (section: Locator) => [
            section.getByRole('heading'),
            podium(section).getByRole('listitem').nth(0),
            podium(section).getByRole('listitem').nth(1),
            podium(section).getByRole('listitem').nth(2),
            section.getByRole('region', { name: 'Your place' }),
            section.getByText('#4', { exact: true }).filter({ visible: true }),
        ]
        const [left, right] = races.map(rows)
        await expect(right[4]).toContainText('You gained no rating in this month.')
        for (const [index, element] of left.entries()) {
            const [a, b] = [(await element.boundingBox())!, (await right[index].boundingBox())!]
            expect(Math.abs(a.y - b.y), `row ${index}`).toBeLessThan(1)
            expect(Math.abs(a.height - b.height), `row ${index}`).toBeLessThan(1)
        }
    })
}

async function pullDown(page: Page) {
    const cdp = await page.context().newCDPSession(page)
    const x = 200
    const start = Date.now() / 1000
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: 180 }], timestamp: start })
    for (let move = 1; move <= 20; move += 1) {
        const y = 180 + Math.min(move, 12) * 14
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }], timestamp: start + move * 0.016 })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: start + 21 * 0.016 })
}

test.describe('Past Winners', () => {
    async function openWinners(page: Page, reply: (url: URL) => FixtureReply) {
        await page.addInitScript(() => localStorage.setItem('utbt:analyticsConsent:v1', 'denied'))
        await serveFixtureSet(page, 'rush-rating')
        await page.route(WINNERS_URL, route => {
            const { status = 200, json } = reply(new URL(route.request().url()))
            return route.fulfill({ status, json })
        })
        await page.goto('/rush-rating?tab=winners')
    }

    test('shows the holders, then one row per period, newest first', async ({ page }) => {
        await openWinners(page, () => ok(rushRatingFixture('winners')))
        const holders = main(page).getByRole('region', { name: 'Current holders' }).getByRole('listitem')
        await expect(holders).toHaveCount(3)
        await expect(holders.nth(0)).toContainText(/Rusher of the Month\s*December 2027.*Alpha.*1,987\s*Rating/)
        await expect(holders.nth(1)).toContainText(/Rising Rusher of the Month\s*December 2027.*Bravo.*\+932\s*Rating gained/)

        const periods = main(page).getByRole('region', { name: 'Winners by period' }).getByRole('listitem')
        await expect(periods.getByRole('heading')).toHaveText(['2027', 'December 2027', 'November 2027'])
        await expect(periods.nth(0)).toContainText(/Rusher of the Year.*Alpha.*21,875\s*Rating/)
        await expect(periods.nth(0)).not.toContainText('Month')
        await expect(periods.nth(1)).toContainText(/Alpha.*1,987\s*Rating\s*Rising Rusher of the Month.*Bravo.*\+932/)
        await expect(main(page)).not.toContainText('2026')
    })

    test('asks the server for each page and keeps the holders', async ({ page }) => {
        const winners = rushRatingFixture('winners')
        const months = Array.from({ length: 24 }, (_, index): RushWinners['periods'][number] => ({
            ...winners.periods[1], key: new Date(Date.UTC(2028, 11 - index)).toISOString().slice(0, 7),
        }))
        await openWinners(page, url => {
            const offset = Number(url.searchParams.get('offset'))
            return ok({ ...winners, total: months.length, periods: months.slice(offset, offset + Number(url.searchParams.get('limit'))) })
        })
        await expect(main(page).getByRole('heading', { name: 'December 2028' })).toBeVisible()
        await main(page).getByRole('button', { name: 'Next ›' }).filter({ visible: true }).click()
        await expect(main(page).getByRole('heading', { name: 'February 2028' })).toBeVisible()
        await expect(main(page).getByRole('heading', { name: 'December 2028' })).toHaveCount(0)
        await expect(main(page).getByRole('heading', { name: 'Current holders' })).toBeVisible()
    })

    test('says when the first titles are awarded', async ({ page }) => {
        await openWinners(page, () => ok(rushRatingFixture('winnersEmpty')))
        await expect(main(page)).toContainText(/The first titles are awarded on Feb \d, 2027, /)
        await expect(main(page).getByRole('heading', { name: 'Current holders' })).toHaveCount(0)
    })

    test('an error offers another try', async ({ page }) => {
        let failing = true
        await openWinners(page, () => failing ? DOWN : ok(rushRatingFixture('winners')))
        await expect(main(page).getByRole('alert')).toContainText('The past winners could not be loaded.')
        failing = false
        await main(page).getByRole('button', { name: 'Try again' }).click()
        await expect(main(page).getByRole('heading', { name: 'December 2027' })).toBeVisible()
    })
})

test('both races are readable at 360 px, and stand side by side on a wide screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await openPeriods(page, '/rush-rating?tab=month&period=2027-02', request => ok(periodBody(request, 'provisional')), WAITING)
    const score = race(page, 'Rusher of the Month')
    const rising = race(page, 'Rising Rusher of the Month')
    await expect(score.getByRole('listitem').first()).toContainText(/Alpha\s*1,926\s*Rating\s*15\/15/)
    await expect(rising.getByRole('listitem').first()).toContainText(/Bravo\s*\+513\s*Rating gained\s*18,077 → 18,590/)
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1)

    const clipped = () => main(page).evaluate(root => [...root.querySelectorAll('section, [role="listitem"], section > div')]
        .filter(element => element.scrollWidth - element.clientWidth > 1).map(element => element.className))
    expect(await clipped()).toEqual([])

    const boxes = async () => [(await score.boundingBox())!, (await rising.boundingBox())!]
    const [above, below] = await boxes()
    expect(below.y).toBeGreaterThanOrEqual(above.y + above.height)

    for (const width of [1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 })
        await expect.poll(async () => { const [left, right] = await boxes(); return right.x >= left.x + left.width && Math.abs(right.y - left.y) < 1 }, `${width}px`).toBe(true)
        expect(await clipped(), `${width}px`).toEqual([])
        expect(await horizontalOverflow(page), `${width}px`).toBeLessThanOrEqual(1)
    }
})
