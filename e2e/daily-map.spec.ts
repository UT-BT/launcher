import { expect, test, type Page } from '@playwright/test'
import type { DailyMapToday } from '../app/utils/dailyMapApi'
import { dailyMapError, dailyMapFixture } from '../app/utils/fixtures/dailyMapFixtures'
import { ROLE } from '../app/utils/roles'
import { horizontalOverflow } from './layout'
import { serveFixtureSet } from './mobile/fixtures/router'
import { sessionRoutes, signedInStorage } from './mobile/fixtures/synthetic/session'
import { ok, type FixtureReply } from './mobile/fixtures/types'

const VIEWER = { id: '101', alias: 'Alpha', flag: 'de' }
const API = /https:\/\/api\.utbt\.net\/v2\/daily-map\//
const RUNNING_MONTH = '2027-02'
const DAY_MS = 86_400_000

const TABS = [
    ['Today', '/map-of-the-day'],
    ['Leaderboards', '/map-of-the-day?tab=leaderboards'],
    ['Past Maps', '/map-of-the-day?tab=past'],
] as const

type TodayReply = () => DailyMapToday | FixtureReply

function refused(code: Parameters<typeof dailyMapError>[0]): FixtureReply {
    const { status, body } = dailyMapError(code)
    return { status, json: body }
}

function found<Row extends { alias: string | null }>(rows: Row[], url: URL) {
    const search = url.searchParams.get('search')?.toLowerCase() ?? ''
    const rowsFound = rows.filter(row => (row.alias ?? '').toLowerCase().includes(search))
    return { total: rowsFound.length, rows: rowsFound }
}

function answer(url: URL, today: DailyMapToday): FixtureReply {
    const [, , , list, name] = url.pathname.replace(/\/$/, '').split('/')
    if (list === 'leaderboards') {
        const month = url.searchParams.get('month') ?? RUNNING_MONTH
        if (name === 'month' && month > RUNNING_MONTH) return refused('daily_map_month_invalid')
        const board = dailyMapFixture(name === 'month' ? 'leaderboardMonth' : name === 'total' ? 'leaderboardTotal' : 'leaderboardStreak')
        const me = today.me ? board.me : null
        return ok({ ...board, month: name === 'month' ? month : null, ...found(board.rows, url), me })
    }
    if (!name) {
        const days = dailyMapFixture('days')
        return ok({ total: days.rows.length, rows: days.rows.map(row => ({ ...row, me: today.me ? row.me : null })) })
    }
    if (name === today.day?.day) return ok({ day: today.day, ...found(today.top, url), me: today.me?.row ?? null })
    const page = dailyMapFixture('day')
    if (name !== page.day.day) return refused('daily_map_day_not_found')
    return ok({ day: page.day, ...found(page.rows, url), me: today.me ? page.me : null })
}

async function open(page: Page, today: DailyMapToday | TodayReply, path = '/map-of-the-day') {
    const reply = typeof today === 'function' ? today : () => today
    const signedIn = typeof today !== 'function' && today.me !== null
    const asked: string[] = []
    let last = typeof today === 'function' ? dailyMapFixture('todayLive') : today
    await page.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
    }, { 'utbt:analyticsConsent:v1': 'denied', ...(signedIn ? signedInStorage(VIEWER) : {}) })
    await serveFixtureSet(page, 'daily-map')
    if (signedIn) {
        for (const { path: route, reply: session } of sessionRoutes(ROLE.USER, VIEWER)) {
            await page.route(url => url.hostname === 'api.utbt.net' && url.pathname.replace(/\/$/, '') === route,
                handler => handler.fulfill({ json: (session as FixtureReply).json }))
        }
    }
    await page.route(API, async route => {
        const url = new URL(route.request().url())
        asked.push(url.pathname.replace('/v2/daily-map/', '') + url.search)
        if (!url.pathname.startsWith('/v2/daily-map/today')) {
            const { status = 200, json } = answer(url, last)
            return route.fulfill({ status, json })
        }
        const answered = reply()
        if ('next_starts_at' in answered) {
            last = answered
            return route.fulfill({ json: ok(answered).json })
        }
        return route.fulfill({ status: answered.status, json: answered.json })
    })
    await page.goto(path)
    return { asked, todayRequests: () => asked.filter(path => path.startsWith('today')).length }
}

function main(page: Page) {
    return page.getByRole('main')
}

function tab(page: Page, name: string) {
    return main(page).getByRole('navigation', { name: 'Map of the Day tabs' }).getByRole('link', { name, exact: true })
}

function board(page: Page, name: string) {
    return main(page).getByRole('navigation', { name: 'Leaderboards' }).getByRole('link', { name, exact: true })
}

function ranking(page: Page, name: string) {
    return main(page).getByRole('list', { name, exact: true }).or(main(page).getByRole('table')).filter({ visible: true })
}

function mapHeading(page: Page, name: string) {
    return main(page).getByRole('region', { name: 'The map' }).getByRole('heading', { name, exact: true })
}

async function expectSquarePicture(page: Page) {
    const picture = main(page).getByRole('region', { name: 'The map' }).locator('> div > div').first()
    for (const [width, side] of [[360, 96], [820, 272], [1440, 272]]) {
        await page.setViewportSize({ width, height: 900 })
        await expect.poll(() => picture.boundingBox()).toMatchObject({ width: side, height: side })
    }
}

function address(page: Page) {
    const { pathname, search } = new URL(page.url())
    return pathname + search
}

async function expectCleanText(page: Page) {
    await expect(page.locator('body')).not.toContainText(/motd/i)
    expect(await horizontalOverflow(page)).toBe(0)
}

const PAGE = 'Leaderboard of the day'

test.describe('Today', () => {
    test('opens from the sidebar, first under Leaderboards', async ({ page, isMobile }) => {
        const pageMounted = page.waitForRequest(/\/v2\/daily-map\/today/)
        await open(page, dailyMapFixture('todaySignedOut'), '/news')
        if (isMobile) await page.getByRole('button', { name: 'Open navigation' }).click()
        await page.getByRole('navigation').getByRole('link', { name: 'Map of the Day', exact: true }).click()
        await pageMounted
        await expect(main(page).getByRole('heading', { name: 'Map of the Day', level: 1 })).toBeVisible()
        expect(address(page)).toBe('/map-of-the-day')
        await expect(page).toHaveTitle('Map of the Day — UTBT.net')
    })

    test('a live day the player has capped shows the map, the goal, the own status and the marks', async ({ page }) => {
        await open(page, dailyMapFixture('todayLive'))
        await expect(mapHeading(page, 'Example')).toBeVisible()
        const map = main(page).getByRole('region', { name: 'The map' })
        await expect(map).toContainText('8.5 (6)')
        await expect(map).toContainText('Mapper')
        await expect(map).toContainText(/Next map in (21h 00m|20h 59m) \d\ds/)
        await expect(map.getByRole('progressbar', { name: 'Shared goal' })).toHaveAttribute('aria-valuetext', '4 of 10 players')
        await expect(map).toContainText('5 Rush points, 10 with the shared goal')

        const own = main(page).getByRole('region', { name: 'Your status' })
        await expect(own).toContainText(/Capped\s*#1.*Unverified/)
        await expect(own).toContainText(/Streak\s*12 days/)
        await expect(own).toContainText(/Freezes\s*1/)

        await expect(ranking(page, PAGE)).toContainText('[TST]-Charlie')
        await expect(ranking(page, PAGE).getByText('Unverified')).toHaveCount(1)
        await expectCleanText(page)
    })

    test('a live day still to do says so', async ({ page }) => {
        await open(page, dailyMapFixture('todayLiveNotDone'))
        await expect(main(page).getByRole('region', { name: 'Your status' })).toContainText('Not capped yet')
        await expect(ranking(page, PAGE)).toContainText('Golf')
    })

    test('a reached goal and a hard day are marked', async ({ page }) => {
        await open(page, dailyMapFixture('todayGoalReached'))
        const map = main(page).getByRole('region', { name: 'The map' })
        await expect(map).toContainText('Hard day')
        await expect(map).toContainText('Reached by 6 players')
        await expect(map).toContainText('10 Rush points')
    })

    test('a cancelled day says so and when the next map comes', async ({ page }) => {
        await open(page, dailyMapFixture('todayCancelled'))
        await expect(mapHeading(page, 'ExampleBroken')).toBeVisible()
        const notice = main(page).getByRole('status').filter({ hasText: 'was cancelled' })
        await expect(notice).toContainText(/The next map comes in (22h 00m|21h 59m) \d\ds/)
        await expect(main(page)).toContainText('New map')
        await expect(main(page)).toContainText('Not rated yet')
        await expect(ranking(page, PAGE)).toContainText('Delta_7')
        await expectCleanText(page)
    })

    test('before the first day the page says when it starts and asks for no leaderboard', async ({ page }) => {
        const { asked } = await open(page, dailyMapFixture('todayNone'))
        const next = main(page).getByRole('region', { name: 'The next map' })
        await expect(next).toContainText(/It starts in (22h 00m|21h 59m) \d\ds \(.*Dec 24/)
        await expect(main(page).getByRole('region', { name: 'Your status' })).toHaveCount(0)
        expect(asked.filter(path => !path.startsWith('today'))).toEqual([])
        await expectCleanText(page)
    })

    test('signed out there is no own status', async ({ page }) => {
        await open(page, dailyMapFixture('todaySignedOut'))
        await expect(ranking(page, PAGE)).toContainText('Alpha')
        await expect(main(page).getByRole('region', { name: 'Your status' })).toHaveCount(0)
        await expect(main(page).getByText('You', { exact: true })).toHaveCount(0)
    })

    test('points are mentioned only on a day that has them', async ({ page }) => {
        await open(page, dailyMapFixture('todayNoBonus'))
        await expect(mapHeading(page, 'ExampleFive')).toBeVisible()
        await main(page).getByText('How the Map of the Day works').click()
        await expect(main(page).getByText('One map a day')).toBeVisible()
        await expect(main(page)).not.toContainText(/points|bonus/i)
    })

    test('the search asks the server and can be cleared', async ({ page }) => {
        await open(page, dailyMapFixture('todaySignedOut'))
        await expect(ranking(page, PAGE)).toContainText('Alpha')
        const search = main(page).getByRole('textbox', { name: 'Search for a rusher' })
        await search.fill('bravo')
        await expect(ranking(page, PAGE)).not.toContainText('Alpha')
        await expect(ranking(page, PAGE)).toContainText(/#3.*Bravo/)
        await search.fill('nobody at all')
        await expect(main(page)).toContainText('No rushers match your search.')
        await main(page).getByRole('button', { name: 'Clear search' }).click()
        await expect(ranking(page, PAGE)).toContainText('Alpha')
    })

    test('a failed load offers another try', async ({ page }) => {
        let down = true
        await open(page, () => (down ? { status: 500, json: { success: false, error: 'down' } } : dailyMapFixture('todaySignedOut')))
        await expect(main(page).getByRole('alert')).toContainText('The Map of the Day could not be loaded.')
        down = false
        await main(page).getByRole('alert').getByRole('button').click()
        await expect(mapHeading(page, 'Example')).toBeVisible()
    })
})

test.describe('The end of the day', () => {
    const live = dailyMapFixture('todaySignedOut')
    const end = Date.parse(live.next_starts_at)
    const nextDay: DailyMapToday = {
        ...live,
        server_now: new Date(end + 4000).toISOString(),
        next_starts_at: new Date(end + DAY_MS).toISOString(),
        day: {
            ...live.day!,
            day: '2027-02-03',
            starts_at: live.next_starts_at,
            ends_at: new Date(end + DAY_MS).toISOString(),
            map: { ...live.day!.map, name: 'CTF-BT-ExampleNext' },
        },
        top: [{ ...live.top[1], place: 1 }],
    }
    const lastMinute = { ...live, server_now: new Date(end - 60_000).toISOString() }

    test('loads the new day once, without a click', async ({ page }) => {
        await page.clock.install({ time: end - 60_000 })
        let day = lastMinute
        const { todayRequests } = await open(page, () => day)
        await expect(mapHeading(page, 'Example')).toBeVisible()
        const before = todayRequests()

        await page.clock.runFor(50_000)
        await expect(main(page)).toContainText(/Next map in \d+s/)
        expect(todayRequests()).toBe(before)

        day = nextDay
        await page.clock.runFor(10_000)
        await page.clock.runFor(2_500)
        await expect(mapHeading(page, 'ExampleNext')).toBeVisible()
        await expect(ranking(page, PAGE)).not.toContainText('Alpha')
        await expect(ranking(page, PAGE)).toContainText('[TST]-Charlie')
        await page.clock.runFor(120_000)
        await expect(main(page)).toContainText(/Next map in 23h 5\dm \d\ds/)
        expect(todayRequests()).toBe(before + 1)
    })

    test('asks again a few times soon, then only every half minute, while the old day is still served', async ({ page }) => {
        await page.clock.install({ time: end - 1000 })
        const startedAt = end - 1000
        let served = 0
        const { todayRequests } = await open(page, () => lastServed())
        function lastServed() {
            served += 1
            return { ...live, server_now: new Date(served === 1 ? startedAt : end + 1000).toISOString() }
        }
        await expect(mapHeading(page, 'Example')).toBeVisible()
        const before = todayRequests()
        await page.clock.runFor(3_000)
        await expect.poll(todayRequests).toBe(before + 1)
        await expect(main(page)).toContainText('Next map in a moment')
        for (const soon of [2, 3, 4]) {
            await page.clock.runFor(5_000)
            await expect.poll(todayRequests).toBe(before + soon)
        }
        await page.clock.runFor(25_000)
        expect(todayRequests()).toBe(before + 4)
        await page.clock.runFor(8_000)
        await expect.poll(todayRequests).toBe(before + 5)
    })

    for (const [name, off] of [['a day ahead', 2 * DAY_MS], ['a day behind', -2 * DAY_MS]] as const) {
        test(`a PC clock ${name} shows the right countdown and never loads in a loop`, async ({ page }) => {
            await page.clock.install({ time: Date.parse(live.server_now) + off })
            const { todayRequests } = await open(page, () => live)
            await expect(main(page)).toContainText(/Next map in (21h 00m|20h 59m) \d\ds/)
            const before = todayRequests()
            await page.clock.runFor(60_000)
            await expect(main(page)).toContainText(/Next map in 20h 5[89]m \d\ds/)
            expect(todayRequests()).toBe(before)
        })
    }
})

test.describe('Leaderboards', () => {
    test('every board has its address, and Back moves between them', async ({ page }) => {
        await open(page, dailyMapFixture('todayLive'))
        await tab(page, 'Leaderboards').click()
        await expect(ranking(page, 'Current streaks')).toContainText(/31 days/)
        await expect(ranking(page, 'Current streaks')).toContainText(/20 days/)
        expect(address(page)).toBe('/map-of-the-day?tab=leaderboards')

        await board(page, 'All time').click()
        await expect(ranking(page, 'Maps capped, all time')).toContainText(/40 maps/)
        expect(address(page)).toBe('/map-of-the-day?tab=leaderboards&board=total')

        await page.goBack()
        await expect(board(page, 'Current streak')).toHaveAttribute('aria-current', 'page')
        await page.goBack()
        await expect(tab(page, 'Today')).toHaveAttribute('aria-current', 'page')
        await expectCleanText(page)
    })

    test('the month steps back and forward, and survives a reload', async ({ page }) => {
        await open(page, dailyMapFixture('todayLive'), '/map-of-the-day?tab=leaderboards&board=month')
        const months = main(page).getByRole('group', { name: 'Choose a month' })
        await expect(months).toContainText('February 2027')
        await expect(main(page).getByRole('region', { name: /^Your place/ })).toContainText(/#9.*Alpha/)
        await expect(ranking(page, 'Maps capped in the month')).toContainText(/30 maps/)

        await months.getByRole('link', { name: 'Earlier month' }).click()
        await expect(months).toContainText('January 2027')
        expect(address(page)).toBe('/map-of-the-day?tab=leaderboards&board=month&month=2027-01')
        await page.reload()
        await expect(months).toContainText('January 2027')
        await expect(ranking(page, 'Maps capped in the month')).toContainText('Bravo')

        await months.getByRole('link', { name: 'Later month' }).click()
        await expect(months).toContainText('February 2027')
        expect(address(page)).toBe('/map-of-the-day?tab=leaderboards&board=month')
    })

    test('a month that has no leaderboard leads back to this month', async ({ page }) => {
        const { asked } = await open(page, dailyMapFixture('todaySignedOut'), '/map-of-the-day?tab=leaderboards&board=month&month=2099-01')
        await expect(main(page).getByRole('alert')).toContainText('There is no leaderboard for this month.')
        await page.goto('/map-of-the-day?tab=leaderboards&board=month&month=nonsense')
        await expect(main(page).getByRole('alert')).toContainText('There is no leaderboard for this month.')
        expect(asked.filter(path => path.includes('nonsense'))).toEqual([])
        await main(page).getByRole('link', { name: 'Go to this month' }).click()
        await expect(ranking(page, 'Maps capped in the month')).toContainText('Bravo')
    })
})

test.describe('Past Maps', () => {
    test('lists the finished days and opens one with its full leaderboard', async ({ page }) => {
        await open(page, dailyMapFixture('todayLive'), '/map-of-the-day?tab=past')
        const days = main(page).getByRole('list', { name: 'Past maps' }).getByRole('listitem')
        await expect(days).toHaveCount(6)
        await expect(days.nth(0)).toContainText(/Mon, Feb 1, 2027.*ExampleTwo.*Bravo.*14 players\s*You: #4/)
        await expect(days.nth(2)).toContainText(/Cancelled.*ExampleBroken/)
        await expect(days.nth(2)).not.toContainText(/nobody|You:/i)
        await expect(days.nth(3)).toContainText('New map')
        await expect(days.nth(4)).toContainText('Nobody capped this map.')

        await days.nth(0).getByRole('link', { name: /^Leaderboard of / }).click()
        expect(address(page)).toBe('/map-of-the-day?tab=past&day=2027-02-01')
        await expect(mapHeading(page, 'ExampleTwo')).toBeVisible()
        await expect(ranking(page, PAGE)).toContainText('Mike')
        await expectCleanText(page)
        await page.goBack()
        await expect(days).toHaveCount(6)
        await expect(tab(page, 'Past Maps')).toHaveAttribute('aria-current', 'page')
        await page.goForward()
        await page.reload()
        await expect(mapHeading(page, 'ExampleTwo')).toBeVisible()
        await expect(ranking(page, PAGE)).toContainText('Mike')
    })

    test('names no winner while no time is verified', async ({ page }) => {
        await open(page, dailyMapFixture('todayLive'))
        const { total, rows: [newest, ...older] } = dailyMapFixture('days')
        const unverified = { ...newest, winner: null }
        await page.route(/\/v2\/daily-map\/days\/?\?/, route => route.fulfill({ json: ok({ total, rows: [unverified, ...older] }).json }))
        await tab(page, 'Past Maps').click()
        const days = main(page).getByRole('list', { name: 'Past maps' }).getByRole('listitem')
        await expect(days.nth(0)).toContainText('No verified time yet.')
        await expect(days.nth(0)).not.toContainText('Bravo')
        await expectCleanText(page)
    })

    test('a faster time without a check stands behind the winner, with its mark', async ({ page }) => {
        await open(page, dailyMapFixture('todayLive'))
        const past = dailyMapFixture('day')
        const rows = past.rows.map(row => row.place === 2 ? { ...row, verified: false, cap_time_seconds: past.rows[0].cap_time_seconds - 1 } : row)
        await page.route(/\/v2\/daily-map\/days\/2027-02-01/, route => route.fulfill({ json: ok({ ...past, rows }).json }))
        await page.goto('/map-of-the-day?tab=past&day=2027-02-01')
        await expect(ranking(page, PAGE)).toContainText(/#1.*Bravo.*#2.*Charlie[^#]*Unverified/)
        await expect(ranking(page, PAGE).getByText('Unverified')).toHaveCount(1)
    })

    test('a day still to come looks exactly like a day that never was', async ({ page }) => {
        const today = dailyMapFixture('todaySignedOut')
        const { asked } = await open(page, today, `/map-of-the-day?tab=past&day=${today.next_starts_at.slice(0, 10)}`)
        const texts: string[] = []
        for (const day of [null, '2019-05-05', 'nonsense']) {
            if (day) await page.goto(`/map-of-the-day?tab=past&day=${day}`)
            await expect(main(page).getByRole('alert')).toContainText('There is no Map of the Day to show for this date.')
            texts.push(await main(page).innerText())
        }
        expect(new Set(texts).size).toBe(1)
        expect(asked.filter(path => path.includes('nonsense'))).toEqual([])
        await main(page).getByRole('link', { name: 'All past maps' }).click()
        await expect(main(page).getByRole('list', { name: 'Past maps' })).toBeVisible()
    })
})

for (const [name, fixture, path, map] of [
    ['a live day', 'todayLive', '/map-of-the-day', 'Example'],
    ['a day without a screenshot', 'todayCancelled', '/map-of-the-day', 'ExampleBroken'],
    ['a past day', 'todayLive', '/map-of-the-day?tab=past&day=2027-02-01', 'ExampleTwo'],
] as const) {
    test(`the picture is a square at every width: ${name}`, async ({ page }) => {
        await open(page, dailyMapFixture(fixture), path)
        await expect(mapHeading(page, map)).toBeVisible()
        await expectSquarePicture(page)
    })
}

test('every tab has its own address', async ({ page }) => {
    await open(page, dailyMapFixture('todayLive'))
    for (const [name, path] of TABS.slice(1)) {
        await tab(page, name).click()
        await expect(tab(page, name)).toHaveAttribute('aria-current', 'page')
        expect(address(page)).toBe(path)
    }
    for (const [name] of [TABS[1], TABS[0]]) {
        await page.goBack()
        await expect(tab(page, name)).toHaveAttribute('aria-current', 'page')
    }
})

test('fits a 360 px phone on every tab', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await open(page, dailyMapFixture('todayLive'))
    await expect(ranking(page, PAGE)).toContainText('Alpha')
    expect(await horizontalOverflow(page)).toBe(0)
    for (const path of ['?tab=leaderboards', '?tab=leaderboards&board=month', '?tab=past', '?tab=past&day=2027-02-01']) {
        await page.goto(`/map-of-the-day${path}`)
        await expect(main(page).getByText('Bravo', { exact: true }).filter({ visible: true }).first()).toBeVisible()
        expect(await horizontalOverflow(page)).toBe(0)
    }
})
