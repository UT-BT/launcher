import path from 'path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import type { SyncMe } from '../app/utils/syncMe'
import { dailyMapFixture } from '../app/utils/fixtures/dailyMapFixtures'
import { ROLE } from '../app/utils/roles'
import { serveFixtureSet } from './mobile/fixtures/router'
import { sessionRoutes, signedInStorage } from './mobile/fixtures/synthetic/session'
import type { FixtureReply } from './mobile/fixtures/types'

const HARNESS = `/@fs/${path.resolve(__dirname, 'dailyMapPlayHarness.html').replace(/\\/g, '/').replace(/^\/+/, '')}`

const MAP = 'CTF-BT-Example'
const HOLD_ID = '0123456789abcdef'
const ALPHA = { id: '101', name: 'Alpha' }
const BRAVO = { id: '102', name: 'Bravo' }
const VIEWER = { id: '900', name: 'TestViewer' }
const GROUP = { id: 9, map_name: MAP, member_count: 2 }
const TAKEN = 'That server was just taken. Pick another one.'

type Person = typeof ALPHA

const player = ({ id, name }: Person) => ({
    id, name, alias: name, ping: 60, time: 300, team: 0, deaths: 0, is_spectator: false, active_title: null,
})

type Listed = Record<string, unknown> & { id: string }

function server(n: number, region: string, overrides: Record<string, unknown> = {}): Listed {
    return {
        id: `srv-${n}`, ip: `192.0.2.${n}`, hostport: 7777, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (${region})`,
        map_name: 'CTF-BT-Other', max_players: 1, player_count: 0, spectators: 0, ruleset: 'certified', region, tournament: false,
        password_protected: false, sync_ready: true, sync_group: null, players: [], ...overrides,
    }
}

const playing = (n: number, who: Person, overrides: Record<string, unknown> = {}) =>
    server(n, 'Germany', { map_name: MAP, player_count: 1, players: [player(who)], ...overrides })

const FREE = [server(60, 'Germany'), server(61, 'Germany'), server(30, 'Poland'), server(31, 'Poland'), server(32, 'Poland'), server(33, 'Poland')]
const POLISH = ['srv-30', 'srv-31', 'srv-32', 'srv-33']

const SYNC_ME: SyncMe = {
    mode: 2, max_list: 100, friends: [], requests: { received: [], sent: [] }, blocked: [], joinable: [],
}

const CAN_JOIN_ALPHA: SyncMe = { ...SYNC_ME, joinable: [{ id: ALPHA.id, answer: 'play' }] }

const READY: FixtureReply = { status: 202, json: { hold: HOLD_ID, state: 'ready' } }
const SWITCHING: FixtureReply = { status: 202, json: { hold: HOLD_ID, state: 'switching' } }
const REFUSED: FixtureReply = { status: 409, json: { message: 'taken' } }

interface Backend {
    servers: Listed[] | 'down'
    listed: Promise<void>
    sync: SyncMe
    hold: (serverId: string) => FixtureReply
    holds: { server_id: string; map_name: string }[]
    holdReads: number
    held: 'switching' | 'ready'
    asks: number
    requests: string[]
}

async function open(page: Page, { query = '', ...setup }: Partial<Pick<Backend, 'servers' | 'listed' | 'sync' | 'hold'>> & { query?: string } = {}) {
    const backend: Backend = { servers: FREE, listed: Promise.resolve(), sync: SYNC_ME, hold: () => READY, holds: [], holdReads: 0, held: 'switching', asks: 0, requests: [], ...setup }
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, async route => {
        const request = route.request()
        const url = new URL(request.url())
        const where = url.pathname.replace(/\/$/, '')
        if (url.hostname === 'gateway.utbt.net' || url.hostname === 'api.utbt.net') backend.requests.push(`${request.method()} ${where}`)
        if (url.hostname === 'gateway.utbt.net' && where === '/server-info') {
            await backend.listed
            return backend.servers === 'down' ? route.fulfill({ status: 503 }) : route.fulfill({ json: backend.servers })
        }
        if (url.hostname !== 'api.utbt.net') return route.abort()
        if (where === '/sync/me') return route.fulfill({ json: backend.sync })
        if (where.startsWith('/sync/me/asks')) {
            backend.asks += 1
            return route.fulfill({ status: 202, json: { ask: HOLD_ID, state: 'waiting' } })
        }
        if (where === '/sync/me/holds') {
            const hold = request.postDataJSON() as Backend['holds'][number]
            backend.holds.push(hold)
            const { status, json } = backend.hold(hold.server_id)
            return route.fulfill({ status, json })
        }
        if (where === `/sync/me/holds/${HOLD_ID}`) {
            backend.holdReads += 1
            return route.fulfill({ json: { state: backend.held, reason: null } })
        }
        return route.abort()
    })
    await page.goto(`${HARNESS}?${query}`)
    return backend
}

function heldBack() {
    let release!: () => void
    const listed = new Promise<void>(resolve => {
        release = resolve
    })
    return { listed, release }
}

const place = (page: Page) => page.locator('[data-play-place]')
const button = (page: Page, name: string) => place(page).getByRole('button', { name, exact: true })
const dialog = (page: Page) => page.locator('[data-modal-backdrop]')
const startButton = (page: Page) => dialog(page).getByRole('button', { name: 'Start', exact: true })

async function playIn(page: Page, label: string, region = 'Poland') {
    await button(page, label).click()
    await expect(startButton(page)).toBeEnabled()
    await expect(dialog(page).getByRole('radio', { name: /Poland/ })).toBeChecked()
    await dialog(page).getByRole('radio', { name: new RegExp(region) }).check()
    await startButton(page).click()
}

interface Launch { kind: 'launch' | 'switch'; ip: string; syncJoin: string | null; syncHold: string | null; asSpectator: boolean }

const launches = (page: Page) => page.evaluate(() =>
    (window as unknown as { dailyMapPlayHarness: { launches: Launch[] } }).dailyMapPlayHarness.launches
        .map(({ kind, ip, syncJoin, syncHold, asSpectator }) => ({ kind, ip, syncJoin, syncHold, asSpectator })))

const steps = (window: Locator) =>
    window.getByRole('list', { name: 'Steps' }).getByRole('listitem').evaluateAll(items =>
        items.map(item => `${item.getAttribute('data-step-state')}: ${item.textContent?.trim()}`))

const LINK_WITH_ALPHA = expect.stringMatching(/^101-[1-9]\d{0,8}$/)

test.describe('on the desktop app', () => {
    test.skip(({ isMobile }) => isMobile, 'the desktop app only')

    test('Play asks for the region with the closest one picked, and Start plays alone there, with a hold and no link', async ({ page }) => {
        const backend = await open(page)
        await expect(place(page).getByRole('button')).toHaveCount(1)
        await button(page, 'Play').click()
        await expect(dialog(page).getByRole('group', { name: 'Pick a region' })).toBeVisible()
        await expect(dialog(page).getByRole('radio', { name: /Poland/ })).toBeChecked()
        await expect(startButton(page)).toBeEnabled()
        expect(backend.holds).toEqual([])
        await startButton(page).click()
        await expect.poll(() => launches(page)).toEqual([
            { kind: 'launch', ip: expect.stringMatching(/^192\.0\.2\.3[0-3]$/), syncJoin: null, syncHold: HOLD_ID, asSpectator: false },
        ])
        expect(backend.holds).toEqual([{ server_id: expect.stringMatching(/^srv-3[0-3]$/), map_name: MAP }])
        await expect.poll(() => steps(dialog(page))).toEqual([
            'done: Putting a hold on the server for you, done',
            'done: Switching the server to Example, done',
            'done: Starting Unreal Tournament, done',
        ])
        await expect(dialog(page)).toContainText('Your server is ready. Have fun!')
        await dialog(page).getByRole('button', { name: 'Close', exact: true }).last().click()
        await expect(dialog(page)).toHaveCount(0)
    })

    test('with someone on the map the button names them, and the game gets the hold and the link', async ({ page }) => {
        test.setTimeout(45_000)
        const backend = await open(page, { sync: CAN_JOIN_ALPHA, servers: [playing(70, ALPHA), ...FREE] })
        await playIn(page, 'Play with Alpha')
        await expect.poll(() => launches(page)).toEqual([
            { kind: 'launch', ip: expect.stringMatching(/^192\.0\.2\.3[0-3]$/), syncJoin: LINK_WITH_ALPHA, syncHold: HOLD_ID, asSpectator: false },
        ])
        await expect(dialog(page).getByRole('heading', { name: 'Play with Alpha' })).toBeVisible()
        await expect(dialog(page).getByRole('listitem').last()).toHaveText('Linking together with the group…')
        backend.servers = [
            playing(70, ALPHA, { sync_group: GROUP }),
            ...FREE.map(free => free.id === backend.holds[0].server_id ? { ...free, map_name: MAP, player_count: 1, players: [player(VIEWER)], sync_group: GROUP } : free),
        ]
        await expect(dialog(page)).toContainText("You're linked with the group. Have fun!", { timeout: 15_000 })
    })

    test('the button waits until it is known whether someone can be joined', async ({ page }) => {
        const { listed, release } = heldBack()
        const backend = await open(page, { listed, sync: CAN_JOIN_ALPHA, servers: [playing(70, ALPHA), ...FREE] })
        await expect.poll(() => backend.requests).toContain('GET /server-info')
        await expect(button(page, 'Play')).toBeDisabled()
        release()
        await expect(button(page, 'Play with Alpha')).toBeEnabled()
    })

    test('someone who must be asked is never picked and never asked', async ({ page }) => {
        const backend = await open(page, {
            sync: { ...SYNC_ME, friends: [{ ...ALPHA, playing: null, online: false }], joinable: [{ id: ALPHA.id, answer: 'ask' }] },
            servers: [playing(70, ALPHA), playing(71, BRAVO), ...FREE],
        })
        await expect.poll(() => backend.requests).toContain('GET /server-info')
        await playIn(page, 'Play')
        await expect.poll(() => launches(page)).toHaveLength(1)
        expect((await launches(page))[0].syncJoin).toBeNull()
        expect(backend.asks).toBe(0)
    })

    test('a partner who leaves after the click costs no error, you play alone', async ({ page }) => {
        const backend = await open(page, { sync: CAN_JOIN_ALPHA, servers: [playing(70, ALPHA), ...FREE] })
        backend.hold = () => {
            backend.servers = FREE
            return READY
        }
        await playIn(page, 'Play with Alpha')
        await expect.poll(() => launches(page)).toHaveLength(1)
        expect((await launches(page))[0]).toMatchObject({ syncJoin: null, syncHold: HOLD_ID })
        await expect(dialog(page)).toContainText("Alpha can't be joined any more, so you play on your own.")
        await expect(dialog(page)).toContainText('Your server is ready. Have fun!')
        await expect(dialog(page).getByRole('alert')).toHaveCount(0)
    })

    test('a partner who leaves while a server of their group is held gets you a server outside the group', async ({ page }) => {
        const theirs = server(20, 'Poland', { map_name: MAP, sync_group: GROUP })
        const backend = await open(page, { sync: CAN_JOIN_ALPHA, servers: [playing(70, ALPHA, { sync_group: GROUP }), theirs, ...FREE] })
        backend.hold = () => {
            backend.servers = [theirs, ...FREE]
            return READY
        }
        await playIn(page, 'Play with Alpha')
        await expect.poll(() => launches(page)).toEqual([
            { kind: 'launch', ip: expect.stringMatching(/^192\.0\.2\.3[0-3]$/), syncJoin: null, syncHold: HOLD_ID, asSpectator: false },
        ])
        expect(backend.holds.map(hold => hold.server_id)).toEqual(['srv-20', expect.stringMatching(/^srv-3[0-3]$/)])
        await expect(dialog(page)).toContainText("Alpha can't be joined any more, so you play on your own.")
        await expect(dialog(page).getByRole('alert')).toHaveCount(0)
    })

    test('with your own Sync Privacy Off you play alone', async ({ page }) => {
        const backend = await open(page, { sync: { ...CAN_JOIN_ALPHA, mode: 4 }, servers: [playing(70, ALPHA), ...FREE] })
        await expect(button(page, 'Play')).toBeEnabled()
        await expect.poll(() => backend.requests).toContain('GET /sync/me')
        await playIn(page, 'Play')
        await expect.poll(() => launches(page)).toHaveLength(1)
        expect((await launches(page))[0].syncJoin).toBeNull()
    })

    test('a taken server moves on to the next, and the line about it goes once the game starts', async ({ page }) => {
        const backend = await open(page)
        backend.hold = () => backend.holds.length === 1 ? REFUSED : SWITCHING
        await playIn(page, 'Play')
        await expect(dialog(page)).toContainText('Trying another server in Poland…')
        backend.held = 'ready'
        await expect.poll(() => launches(page)).toHaveLength(1)
        expect(new Set(backend.holds.map(hold => hold.server_id)).size).toBe(2)
        await expect(dialog(page)).toContainText('Your server is ready. Have fun!')
        await expect(dialog(page)).not.toContainText('Trying another server')
    })

    test('three taken servers in the region end with the message and the region picker to try again', async ({ page }) => {
        const backend = await open(page, {
            hold: serverId => POLISH.includes(serverId) ? REFUSED : READY,
            servers: [
                server(1, 'Norway', { ruleset: 'casual', max_players: 12 }),
                server(2, 'Norway', { player_count: 1, players: [player(BRAVO)] }),
                server(3, 'Norway', { password_protected: true }),
                server(4, 'Norway', { tournament: true }),
                server(5, 'Norway', { sync_ready: false }),
                ...FREE,
            ],
        })
        await playIn(page, 'Play')
        await expect(dialog(page).getByRole('alert')).toHaveText(TAKEN)
        expect(backend.holds).toHaveLength(3)
        expect(new Set(backend.holds.map(hold => hold.server_id)).size).toBe(3)
        expect(backend.holds.every(hold => POLISH.includes(hold.server_id))).toBe(true)
        expect(await launches(page)).toEqual([])
        await expect(dialog(page).locator('[data-region]')).toHaveCount(2)
        await expect(dialog(page).locator('[data-region="poland"]')).toContainText('1 free')

        await dialog(page).getByRole('radio', { name: /Germany/ }).check()
        await startButton(page).click()
        await expect.poll(async () => (await launches(page)).map(launch => launch.ip)).toEqual([expect.stringMatching(/^192\.0\.2\.6[01]$/)])
    })

    test('another region is used once picked, and an open game switches to it', async ({ page }) => {
        await open(page, { query: 'game=open' })
        await playIn(page, 'Play', 'Germany')
        await expect.poll(() => launches(page)).toEqual([
            { kind: 'switch', ip: expect.stringMatching(/^192\.0\.2\.6[01]$/), syncJoin: null, syncHold: HOLD_ID, asSpectator: false },
        ])
        await expect.poll(async () => (await steps(dialog(page)))[2]).toBe('done: Switching your game to the server, done')
    })

    test('Start waits for the servers, and Cancel before that stops everything', async ({ page }) => {
        const { listed, release } = heldBack()
        const backend = await open(page, { listed, sync: { ...SYNC_ME, mode: 4 } })
        await button(page, 'Play').click()
        await expect(startButton(page)).toBeDisabled()
        await dialog(page).getByRole('button', { name: 'Cancel' }).click()
        await expect(dialog(page)).toHaveCount(0)
        const answered = page.waitForResponse(/\/server-info/)
        release()
        await answered
        await expect(button(page, 'Play')).toBeEnabled()
        expect(backend.holds).toEqual([])
        expect(await launches(page)).toEqual([])
    })

    test('Cancel while the server switches stops everything', async ({ page }) => {
        const backend = await open(page, { hold: () => SWITCHING })
        await playIn(page, 'Play')
        await expect(dialog(page).getByRole('listitem').nth(1)).toHaveText('Switching the server to Example…')
        await expect.poll(() => backend.holdReads).toBeGreaterThan(0)
        await dialog(page).getByRole('button', { name: 'Cancel' }).click()
        await expect(dialog(page)).toHaveCount(0)
        const reads = backend.holdReads
        await page.waitForTimeout(1500)
        expect(backend.holdReads).toBeLessThanOrEqual(reads + 1)
        expect(await launches(page)).toEqual([])
        await expect(button(page, 'Play')).toBeEnabled()
    })

    test('no free server and an unreadable list both say so and can be tried again', async ({ page }) => {
        const backend = await open(page, { servers: 'down' })
        await button(page, 'Play').click()
        await expect(dialog(page).getByRole('alert')).toHaveText("The server list can't be read right now. Try again in a minute.")
        backend.servers = [playing(70, ALPHA)]
        await dialog(page).getByRole('button', { name: 'Try again' }).click()
        await expect(dialog(page)).toContainText('No server is free right now.')
        backend.servers = FREE
        await dialog(page).getByRole('button', { name: 'Try again' }).click()
        await startButton(page).click()
        await expect.poll(() => launches(page)).toHaveLength(1)
    })

    test('without a known ping every region can still be picked', async ({ page }) => {
        await open(page, { query: 'ping=none' })
        await button(page, 'Play').click()
        await dialog(page).getByRole('radio', { name: /Poland/ }).check()
        await startButton(page).click()
        await expect.poll(async () => (await launches(page)).map(launch => launch.ip)).toEqual([expect.stringMatching(/^192\.0\.2\.3[0-3]$/)])
    })

    for (const [query, reason] of [['install=none', 'No valid UT99 installation found'], ['signed=out', 'Sign in to play the Map of the Day.']] as const) {
        test(`the button is disabled with its reason below it: ${reason}`, async ({ page }) => {
            await open(page, { query })
            await expect(place(page).getByText(reason)).toBeVisible()
            await expect(button(page, 'Play')).toBeDisabled()
            await expect(button(page, 'Play')).toHaveAccessibleDescription(reason)
        })
    }
})

test('a cancelled day has no button', async ({ page }) => {
    const backend = await open(page, { query: 'day=cancelled' })
    await expect(place(page)).toBeAttached()
    await expect(place(page)).toBeEmpty()
    expect(backend.requests).toEqual([])
})

test.describe('on the website', () => {
    test('the button shows nothing and asks for nothing, wherever it is placed', async ({ page }) => {
        const backend = await open(page, { query: 'app=web', sync: CAN_JOIN_ALPHA, servers: [playing(70, ALPHA), ...FREE] })
        await expect(place(page)).toBeAttached()
        await expect(place(page)).toBeEmpty()
        expect(backend.requests).toEqual([])
    })

    test('the page has no Play button, not even a disabled one', async ({ page }) => {
        const viewer = { id: VIEWER.id, alias: VIEWER.name, flag: 'de' }
        await page.addInitScript(storage => {
            for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
        }, { 'utbt:analyticsConsent:v1': 'denied', ...signedInStorage(viewer) })
        await serveFixtureSet(page, 'daily-map')
        for (const { path: route, reply } of sessionRoutes(ROLE.USER, viewer)) {
            await page.route(url => url.hostname === 'api.utbt.net' && url.pathname.replace(/\/$/, '') === route,
                handler => handler.fulfill({ json: (reply as FixtureReply).json }))
        }
        await page.route(/https:\/\/api\.utbt\.net\/v2\/daily-map\/today/, route =>
            route.fulfill({ json: { success: true, data: dailyMapFixture('todayLive') } }))
        await page.goto('/map-of-the-day')
        const main = page.getByRole('main')
        await expect(main.getByRole('region', { name: 'Your status' })).toBeVisible()
        await expect(main.getByRole('button', { name: /^Play/ })).toHaveCount(0)
        await expect(main.locator('[data-daily-map-play]')).toHaveCount(0)
    })
})
