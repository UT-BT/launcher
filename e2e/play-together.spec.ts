import path from 'path'
import { devices, expect, test, type Locator, type Page } from '@playwright/test'
import type { SyncMe } from '../app/utils/syncMe'
import { mockApi } from './sidebarRail'

const VIEWER = { id: '900000000000000000', alias: 'TestViewer' }
const ANN = { id: '900000000000000001', name: 'AmberFox' }
const BOB = { id: '900000000000000002', name: 'BasaltFox' }

const GROUP = { id: 9, map_name: 'CTF-BT-TestSkyline', member_count: 2 }

const player = (entry: { id: string; name: string }) => ({
    id: entry.id, name: entry.name, alias: entry.name, ping: 60, time: 300, team: 0, deaths: 0, is_spectator: false, active_title: null,
})

const server = (n: number, overrides: Record<string, unknown>) => ({
    id: `00000000-0000-4000-c000-00000000000${n}`, ip: `192.0.2.${n}`, hostport: 7777,
    hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (Germany)`, map_name: 'CTF-BT-TestSkyline',
    max_players: 1, player_count: 0, spectators: 0, ruleset: 'certified', region: 'Germany', tournament: false,
    password_protected: false, sync_ready: true, sync_group: null, players: [], ...overrides,
})

const SERVERS = [
    server(1, { player_count: 1, players: [player(ANN)], sync_group: GROUP }),
    server(2, { sync_group: GROUP }),
    server(3, { map_name: 'CTF-BT-TestHarbor', player_count: 1, players: [player(BOB)] }),
    server(4, { map_name: 'CTF-BT-TestHarbor' }),
]

const OFF_SYNC_ME: SyncMe = {
    mode: 4,
    max_list: 100,
    friends: [{ ...ANN, playing: { server_id: SERVERS[0].id, map_name: 'CTF-BT-TestSkyline', spectator: false }, online: false }],
    requests: { received: [], sent: [] },
    blocked: [],
    joinable: [],
}

const ASK_SYNC_ME: SyncMe = {
    ...OFF_SYNC_ME,
    mode: 2,
    joinable: [{ id: ANN.id, answer: 'play' }, { id: BOB.id, answer: 'ask' }],
}

async function serve(page: Page, syncMe: SyncMe = OFF_SYNC_ME) {
    await page.addInitScript(viewer => {
        localStorage.setItem('utbt:analyticsConsent:v1', 'denied')
        localStorage.setItem('utbt:serversPageTutorial:v1', JSON.stringify({ seen: true, version: 1 }))
        localStorage.setItem('utbt:webAuth:v1', JSON.stringify({
            discordId: viewer.id,
            username: 'testviewer',
            avatar: '',
            accessToken: 'play-token',
            refreshToken: 'play-refresh',
            expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        }))
    }, VIEWER)
    await mockApi(page)
    await page.route(/https:\/\/(api|gateway)\.utbt\.net\/.*/, async route => {
        const url = new URL(route.request().url())
        const path = url.pathname.replace(/\/$/, '')
        if (url.hostname === 'gateway.utbt.net') {
            await route.fulfill({ json: path === '/server-info' ? SERVERS : [] })
            return
        }
        if (path === '/sync/me') {
            await route.fulfill({ json: syncMe, headers: { 'Cache-Control': 'no-store' } })
            return
        }
        if (path === '/users/me') {
            await route.fulfill({ json: { success: true, data: { ...VIEWER, utbt_role: 0, twitch_url: null } } })
            return
        }
        if (path === '/user_state') {
            await route.fulfill({ json: { success: true, data: { state: {}, seen: {}, updated_at: null } } })
            return
        }
        await route.fallback()
    })
}

const PLAY_BUTTONS = /^(Play|Play together|Ask to play|Not joinable|Watch|Play with .*|Watch .*|Join options for .*)$/

async function expectNoPlayButtons(page: Page) {
    await expect(page.getByRole('button', { name: PLAY_BUTTONS })).toHaveCount(0)
    await expect(page.locator('[data-own-off-hint], [data-group-actions], [data-play-with]')).toHaveCount(0)
}

test.describe('the web', () => {
    test.skip(({ isMobile }) => isMobile, 'the phone has its own test below')

    test('shows no Play, Play together or Watch on server rows, group headers or the dock, and no Off hint', async ({ page }) => {
        await serve(page)
        await page.goto('/servers')
        const table = page.getByRole('main').getByRole('table')
        await expect(table.locator('[data-sync-group]')).toHaveCount(1)
        await expect(table.getByRole('img', { name: 'Friend' })).toHaveCount(1)
        await expectNoPlayButtons(page)

        await page.locator('[data-friends-pill]').click()
        const card = page.locator('[data-friends-card]')
        await expect(card.getByRole('list', { name: 'Playing now' })).toContainText(ANN.name)
        await expectNoPlayButtons(page)
    })

    test('shows no Ask to play or Not joinable when your sync data says who you can play with', async ({ page }) => {
        await serve(page, ASK_SYNC_ME)
        const synced = page.waitForResponse(response => new URL(response.url()).pathname === '/sync/me')
        await page.goto('/servers')
        await synced
        const table = page.getByRole('main').getByRole('table')
        await expect(table.locator('[data-sync-group]')).toHaveCount(1)
        await expect(table.getByRole('img', { name: 'Friend' })).toHaveCount(1)
        await expectNoPlayButtons(page)
        await expect(page.getByText(/^(Ask to play|Not joinable)$/)).toHaveCount(0)
    })
})

test.describe('on a phone', () => {
    const { defaultBrowserType: _browser, ...pixel } = devices['Pixel 7']
    test.use(pixel)

    test('shows no Play, Play together, Ask to play or Watch on server cards or in the dock sheet', async ({ page }) => {
        await serve(page, ASK_SYNC_ME)
        await page.goto('/servers')
        await expect(page.locator('[data-server-row]').first()).toBeVisible()
        await expect(page.getByRole('img', { name: 'Friend' }).first()).toBeVisible()
        await expectNoPlayButtons(page)

        await page.locator('[data-friends-pill]').click()
        const sheet = page.locator('[data-modal-backdrop]').filter({ has: page.locator('[data-friends-dock-panel]') })
        await expect(sheet.getByRole('list', { name: 'Playing now' })).toContainText(ANN.name)
        await expectNoPlayButtons(page)
    })
})

const GROUP_HARNESS = `/@fs/${path.resolve(__dirname, 'groupPickersHarness.html').replace(/\\/g, '/').replace(/^\/+/, '')}`

interface GroupHarness {
    opened: { target: string; serverId: string; ask: boolean }[]
    watched: { serverId: string; follow: string | null }[]
}

async function openGroup(page: Page, which: 'play' | 'ask' | 'none') {
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort())
    await page.goto(`${GROUP_HARNESS}?case=${which}`)
    const actions = page.locator('[data-group-actions]')
    await expect(actions).toBeVisible()
    return actions
}

const harnessCalls = (page: Page) => page.evaluate(() => (window as unknown as { groupHarness: GroupHarness }).groupHarness)

test.describe('a synced group header on the desktop app', () => {
    test.skip(({ isMobile }) => isMobile, 'the desktop app only')

    test('goes straight into Play together through the member who lets you in, even when others ask first', async ({ page }) => {
        const actions = await openGroup(page, 'play')
        await expect(actions.getByRole('button')).toHaveCount(2)
        await expect(actions.getByRole('button').first()).toHaveText('Play together')
        await actions.getByRole('button', { name: 'Join options for the synced group' }).click()
        await expect(page.getByRole('menuitem')).toHaveText(['Play together', 'Watch'])
        await page.keyboard.press('Escape')
        await actions.getByRole('button', { name: 'Play together' }).click()
        expect((await harnessCalls(page)).opened).toEqual([{ target: '900000000000000002', serverId: 's2', ask: false }])
        await expect(page.locator('[data-group-picker]')).toHaveCount(0)
    })

    test('leads with Watch and keeps Not joinable, disabled with its reason, in the menu when nobody in the group qualifies', async ({ page }) => {
        const actions = await openGroup(page, 'none')
        await expect(actions.getByRole('button', { name: 'Watch' })).toBeEnabled()
        await expect(actions.getByRole('button', { name: 'Not joinable' })).toHaveCount(0)
        await actions.getByRole('button', { name: 'Join options for the synced group' }).click()
        const notJoinable = page.getByRole('menuitem', { name: /^Not joinable/ })
        await expect(notJoinable).toHaveAttribute('aria-disabled', 'true')
        await expect(notJoinable).toContainText('Nobody here can be joined right now.')
        await expect(page.getByRole('menuitem', { name: 'Watch' })).toBeEnabled()
    })

    test('Ask to play opens a picker of every player with their map, flag and state, and asks only the one you choose', async ({ page }) => {
        const actions = await openGroup(page, 'ask')
        await actions.getByRole('button', { name: 'Ask to play' }).hover()
        await expect(page.getByText('Choose a player in the group to ask.', { exact: true })).toBeVisible()
        await actions.getByRole('button', { name: 'Ask to play' }).click()
        const picker = page.locator('[data-group-picker="ask"]')
        await expect(picker).toBeVisible()
        expect((await harnessCalls(page)).opened).toEqual([])
        await expect(picker.locator('[data-group-picker-line]')).toHaveText(
            'Joining a synced group links you with everyone in it. Select a player below to ask if you can join.',
        )
        expect(await picker.textContent()).not.toContain(';')
        const rows = picker.locator('[data-group-player]')
        await expect(rows).toHaveCount(3)
        expect(await rows.evaluateAll(items => items.map(item => item.getAttribute('data-group-player-state')))).toEqual(['ask', 'ask', 'none'])
        await expect(rows.nth(0)).toContainText('AmberFox')
        await expect(rows.nth(0)).toContainText('Alpha')
        await expect(rows.nth(0).getByRole('img', { name: 'Germany · Certified Server #1' })).toBeVisible()
        await expect(rows.nth(1)).toContainText('CedarFox')
        await expect(rows.nth(1).getByRole('img', { name: 'United Kingdom · Certified Server #3' })).toBeVisible()
        await expect(rows.nth(2)).toContainText('BasaltFox')
        await expect(rows.nth(2).getByRole('button', { name: 'Not joinable' })).toBeDisabled()
        expect(Number(await rows.nth(2).evaluate(item => getComputedStyle(item).opacity))).toBeLessThan(1)
        await expect(picker).not.toContainText('Onlooker')

        await rows.nth(1).getByRole('button', { name: 'Ask to play' }).click()
        await expect(page.locator('[data-group-picker]')).toHaveCount(0)
        expect((await harnessCalls(page)).opened).toEqual([{ target: '900000000000000003', serverId: 's3', ask: true }])
    })

    test('Watch opens a picker of the group servers with their player, map and flag, and spectates the one you pick, viewing its player', async ({ page }) => {
        const actions = await openGroup(page, 'ask')
        await actions.getByRole('button', { name: 'Join options for the synced group' }).click()
        await page.getByRole('menuitem', { name: 'Watch' }).click()
        const picker = page.locator('[data-group-picker="watch"]')
        await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('[data-modal-backdrop]')))).toBe(true)
        await expect(picker.locator('[data-group-picker-line]')).toHaveText('You can follow every player in the group from whichever server you pick.')
        const rows = picker.locator('[data-group-watch]')
        expect(await rows.evaluateAll(items => items.map(item => item.getAttribute('data-group-watch')))).toEqual(['s1', 's2', 's3'])
        expect(await rows.evaluateAll(items => items.map(item => item.querySelector('[data-friend-icon]')?.getAttribute('aria-label') ?? null))).toEqual([null, null, 'Friend'])
        await expect(rows.nth(1)).toContainText('BasaltFox')
        await expect(rows.nth(1)).toContainText('Bravo')
        await expect(rows.nth(1).getByRole('img', { name: 'Poland · Certified Server #2' })).toBeVisible()

        await rows.nth(1).getByRole('button', { name: 'Watch' }).click()
        await expect(page.locator('[data-group-picker]')).toHaveCount(0)
        expect(await harnessCalls(page)).toEqual({ opened: [], watched: [{ serverId: 's2', follow: '900000000000000002' }] })
    })
})

const PLAY_WITH_HARNESS = `/@fs/${path.resolve(__dirname, 'playWithHarness.html').replace(/\\/g, '/').replace(/^\/+/, '')}`

const HOLD_ID = '0123456789abcdef'
const ASK_ID = 'fedcba9876543210'

interface PlayWithCalls {
    launches: { kind: 'launch' | 'switch'; ip: string; port: number; asSpectator: boolean; syncJoin: string | null; syncHold: string | null; follow: string | null }[]
    ini: string[]
}

const viewer = () => ({ ...player({ id: VIEWER.id, name: VIEWER.alias }) })

const POLAND = server(5, { region: 'Poland', hostname: '[UTBT.NET] - BunnyTrack Certified Server #5 (Poland)' })

type HoldAnswer = { status: number; json: Record<string, unknown>; delay?: number }

const HOLD_READY: HoldAnswer = { status: 202, json: { hold: HOLD_ID, state: 'ready' } }

async function openPlayWith(page: Page, { game = 'closed', ask = false, hold = () => HOLD_READY, more = [] }: {
    game?: 'open' | 'closed'
    ask?: boolean
    hold?: (serverId: string, count: number) => HoldAnswer
    more?: ReturnType<typeof server>[]
} = {}) {
    const state = { linked: false, listReads: 0, asks: [] as string[], holds: [] as string[] }
    const listed = () => state.linked
        ? [SERVERS[0], server(2, { sync_group: GROUP, player_count: 1, players: [viewer()] }), SERVERS[2], SERVERS[3], POLAND, ...more]
        : [...SERVERS, POLAND, ...more]
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, async route => {
        const request = route.request()
        const url = new URL(request.url())
        const path = url.pathname.replace(/\/$/, '')
        if (url.hostname === 'gateway.utbt.net' && path === '/server-info') {
            state.listReads += 1
            await route.fulfill({ json: listed() })
            return
        }
        if (url.hostname !== 'api.utbt.net') {
            await route.abort()
            return
        }
        if (path === '/sync/me') {
            await route.fulfill({ json: { ...ASK_SYNC_ME, friends: ask ? [] : ASK_SYNC_ME.friends }, headers: { 'Cache-Control': 'no-store' } })
            return
        }
        if (path === '/sync/me/holds' && request.method() === 'POST') {
            const serverId = (request.postDataJSON() as { server_id: string }).server_id
            state.holds.push(serverId)
            const answer = hold(serverId, state.holds.length)
            if (answer.delay) await new Promise(resolve => setTimeout(resolve, answer.delay))
            await route.fulfill({ status: answer.status, json: answer.json })
            return
        }
        if (path === '/sync/me/asks' && request.method() === 'POST') {
            state.asks.push('POST')
            await route.fulfill({ status: 202, json: { ask: ASK_ID, state: 'waiting' } })
            return
        }
        if (path === `/sync/me/asks/${ASK_ID}`) {
            state.asks.push(request.method())
            await (request.method() === 'DELETE' ? route.fulfill({ status: 204 }) : route.fulfill({ json: { state: 'waiting' } }))
            return
        }
        await route.abort()
    })
    await page.goto(`${PLAY_WITH_HARNESS}?game=${game}${ask ? '&ask=1' : ''}`)
    const dialog = page.locator('[data-modal-backdrop]').filter({ has: page.getByRole('heading', { name: `Play with ${ANN.name}` }) })
    await expect(dialog).toBeVisible()
    return { dialog, state }
}

const playWithCalls = (page: Page) => page.evaluate(() => (window as unknown as { playWithHarness: PlayWithCalls }).playWithHarness)

const regionRows = (dialog: Locator) =>
    dialog.locator('[data-region]').evaluateAll(rows => rows.map(row =>
        `${row.getAttribute('data-region')}${row.querySelector('input')?.checked ? '*' : ''} ${row.textContent?.replace(/\s+/g, ' ').trim()}`))

const stepTexts = (dialog: Locator) =>
    dialog.getByRole('list', { name: 'Steps' }).getByRole('listitem').evaluateAll(items =>
        items.map(item => `${item.getAttribute('data-step-state')} ${item.textContent?.trim()}`))

test.describe('the Play with window on the desktop app', () => {
    test.skip(({ isMobile }) => isMobile, 'the desktop app only')

    test('Watch instead starts the closed game on their server as a spectator that views them', async ({ page }) => {
        const { dialog } = await openPlayWith(page)
        await dialog.getByRole('button', { name: `Watch ${ANN.name} instead` }).click()
        await expect.poll(async () => (await playWithCalls(page)).launches).toEqual([
            { kind: 'launch', ip: '192.0.2.1', port: 7777, asSpectator: false, syncJoin: null, syncHold: null, follow: ANN.id },
        ])
        expect((await playWithCalls(page)).ini).toEqual(['User.ini [DefaultPlayer] OverrideClass=Botpack.CHSpectator'])
        await expect(dialog).toHaveCount(0)
    })

    test('Watch instead moves the open game to their server as a spectator that views them', async ({ page }) => {
        const { dialog } = await openPlayWith(page, { game: 'open' })
        await dialog.getByRole('button', { name: `Watch ${ANN.name} instead` }).click()
        await expect.poll(async () => (await playWithCalls(page)).launches).toEqual([
            { kind: 'switch', ip: '192.0.2.1', port: 7777, asSpectator: true, syncJoin: null, syncHold: null, follow: ANN.id },
        ])
        expect((await playWithCalls(page)).ini).toEqual([])
    })

    test('Play together through a region with the game closed starts it on the group server there and ends linked', async ({ page }) => {
        test.setTimeout(45_000)
        const { dialog, state } = await openPlayWith(page)
        await expect(dialog.locator('[data-play-with-relation]')).toHaveText('You will get your own server to play this map together with them.')
        await expect(dialog).not.toContainText('linked with theirs')
        await expect(dialog.getByRole('group', { name: 'Pick a region' })).toBeVisible()
        await expect.poll(() => regionRows(dialog)).toEqual(['germany* Germany2 free', 'poland Poland1 free'])
        await expect(dialog.locator('[data-region="germany"] img')).toHaveAttribute('src', 'https://flagcdn.com/w40/de.png')
        await expect(dialog.locator('[data-region-server]')).toHaveCount(0)
        await expect(dialog).not.toContainText('Show all')
        await dialog.getByRole('button', { name: 'Play together' }).click()

        await expect.poll(async () => (await playWithCalls(page)).launches).toEqual([
            { kind: 'launch', ip: '192.0.2.2', port: 7777, asSpectator: false, syncJoin: expect.stringMatching(new RegExp(`^${ANN.id}-[1-9]\\d{0,8}$`)), syncHold: HOLD_ID, follow: null },
        ])
        expect((await playWithCalls(page)).ini).toContain('User.ini [DefaultPlayer] OverrideClass=')
        await expect.poll(() => stepTexts(dialog)).toEqual([
            'done Putting a hold on the server for you, done',
            'done The server is already on TestSkyline, done',
            'done Starting Unreal Tournament, done',
            'current Linking together with the group…',
        ])
        await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeVisible()
        const readsBeforeLink = state.listReads
        state.linked = true

        await expect(dialog.locator('[data-play-with-linked]')).toHaveText("You're linked with the group. Have fun!", { timeout: 15_000 })
        expect(state.listReads).toBe(readsBeforeLink + 1)
        expect(state.holds).toEqual([SERVERS[1].id])
        expect(await stepTexts(dialog)).toEqual([
            'done Putting a hold on the server for you, done',
            'done The server is already on TestSkyline, done',
            'done Starting Unreal Tournament, done',
            'done Linking together with the group, done',
        ])
        await expect(dialog.locator('[data-play-with-in-game]')).toHaveCount(0)
        await dialog.getByRole('button', { name: 'Close', exact: true }).click()
        await expect(dialog).toHaveCount(0)
    })

    test('Play together with the game open switches the running game to the held server with the same link request', async ({ page }) => {
        const { dialog } = await openPlayWith(page, { game: 'open' })
        await expect(dialog.locator('[data-region="germany"]')).toBeVisible()
        await dialog.getByRole('button', { name: 'Play together' }).click()
        await expect.poll(async () => (await playWithCalls(page)).launches).toEqual([
            { kind: 'switch', ip: '192.0.2.2', port: 7777, asSpectator: false, syncJoin: expect.stringMatching(new RegExp(`^${ANN.id}-[1-9]\\d{0,8}$`)), syncHold: HOLD_ID, follow: null },
        ])
        expect((await playWithCalls(page)).ini).toEqual([])
        await expect.poll(async () => (await stepTexts(dialog))[2]).toBe('done Switching your game to the server, done')
        await expect(dialog.getByRole('listitem').nth(3)).toHaveText('Linking together with the group…')
    })

    test('Play together through a specific server lists only the selected region and plays on the one you pick', async ({ page }) => {
        const { dialog, state } = await openPlayWith(page)
        await expect(dialog.locator('[data-region="germany"]')).toBeVisible()
        await dialog.getByRole('button', { name: 'Choose a specific server' }).click()
        await expect(dialog.getByRole('group', { name: 'Pick a server in Germany' })).toBeVisible()
        await expect(dialog.locator('[data-region]')).toHaveCount(0)
        await expect.poll(() => dialog.locator('[data-region-server]').evaluateAll(rows => rows.map(row => row.getAttribute('data-region-server'))))
            .toEqual([SERVERS[1].id, SERVERS[3].id])
        await expect(dialog.locator(`[data-region-server="${SERVERS[1].id}"]`)).toContainText('Ready: already linked with their group')
        await expect(dialog.locator(`[data-region-server="${SERVERS[3].id}"]`)).toContainText('Switches to TestSkyline')

        await dialog.getByRole('button', { name: 'Choose a region instead' }).click()
        await expect(dialog.locator('[data-region]')).toHaveCount(2)
        await dialog.getByRole('radio', { name: /Poland/ }).check()
        await dialog.getByRole('button', { name: 'Choose a specific server' }).click()
        await expect(dialog.getByRole('group', { name: 'Pick a server in Poland' })).toBeVisible()
        await expect(dialog.locator('[data-region-server]')).toHaveCount(1)
        await dialog.getByRole('button', { name: 'Choose a region instead' }).click()
        await dialog.getByRole('radio', { name: /Germany/ }).check()
        await dialog.getByRole('button', { name: 'Choose a specific server' }).click()

        await dialog.locator(`[data-region-server="${SERVERS[3].id}"]`).getByRole('radio').check()
        await dialog.getByRole('button', { name: 'Play together' }).click()
        await expect.poll(async () => (await playWithCalls(page)).launches.map(launch => launch.ip)).toEqual(['192.0.2.4'])
        expect(state.holds).toEqual([SERVERS[3].id])
        await expect.poll(async () => (await stepTexts(dialog))[1]).toBe('done Switching the server to TestSkyline, done')
    })

    test('a taken server makes it try another server in the same region, then the region drops out with the error', async ({ page }) => {
        const taken: HoldAnswer = { status: 409, json: { error: 'taken', message: 'taken' } }
        const { dialog, state } = await openPlayWith(page, { hold: (_id, count) => count === 1 ? taken : { ...taken, delay: 1500 } })
        await expect(dialog.locator('[data-region="germany"]')).toBeVisible()
        await dialog.getByRole('button', { name: 'Play together' }).click()
        await expect(dialog.locator('[data-play-with-retry]')).toHaveText('Trying another server in Germany…')
        await expect(dialog.getByRole('listitem').first()).toHaveText('Putting a hold on the server for you…')

        await expect(dialog.getByRole('alert')).toHaveText('That server was just taken. Pick another one.')
        expect(state.holds).toEqual([SERVERS[1].id, SERVERS[3].id])
        await expect(dialog.locator('[data-play-with-retry]')).toHaveCount(0)
        await expect.poll(() => regionRows(dialog)).toEqual(['poland* Poland1 free'])
        expect((await playWithCalls(page)).launches).toEqual([])
    })

    test('never offers a server that cannot take a hold: a region of only such servers is gone, a mixed region holds its ready one', async ({ page }) => {
        const norway = (n: number) =>
            server(n, { region: 'Norway', hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (Norway)`, sync_ready: false })
        const unready = server(8, { sync_group: GROUP, sync_ready: false })
        const { dialog, state } = await openPlayWith(page, { more: [norway(6), norway(7), unready] })
        await expect.poll(() => regionRows(dialog)).toEqual(['germany* Germany2 free', 'poland Poland1 free'])
        await expect(dialog.locator('[data-region="norway"]')).toHaveCount(0)
        await dialog.getByRole('button', { name: 'Choose a specific server' }).click()
        await expect.poll(() => dialog.locator('[data-region-server]').evaluateAll(rows => rows.map(row => row.getAttribute('data-region-server'))))
            .toEqual([SERVERS[1].id, SERVERS[3].id])
        await dialog.getByRole('button', { name: 'Choose a region instead' }).click()
        await dialog.getByRole('button', { name: 'Play together' }).click()
        await expect.poll(async () => (await playWithCalls(page)).launches.map(launch => launch.ip)).toEqual(['192.0.2.2'])
        expect(state.holds).toEqual([SERVERS[1].id])
    })

    test('a server that is not available is named in the error', async ({ page }) => {
        const offline: HoldAnswer = { status: 404, json: { error: 'offline', message: 'offline' } }
        const { dialog, state } = await openPlayWith(page, { hold: () => offline })
        await expect(dialog.locator('[data-region="poland"]')).toBeVisible()
        await dialog.getByRole('radio', { name: /Poland/ }).check()
        await dialog.getByRole('button', { name: 'Play together' }).click()
        await expect(dialog.getByRole('alert')).toHaveText("PL 5 isn't available right now.")
        expect(state.holds).toEqual([POLAND.id])
        expect((await playWithCalls(page)).launches).toEqual([])
    })

    test('closing the window while it waits for the link stops reading the server list', async ({ page }) => {
        test.setTimeout(30_000)
        const { dialog, state } = await openPlayWith(page)
        await expect(dialog.locator('[data-region="germany"]')).toBeVisible()
        await dialog.getByRole('button', { name: 'Play together' }).click()
        await expect(dialog.getByRole('listitem').nth(3)).toHaveText('Linking together with the group…')
        await dialog.getByRole('button', { name: 'Close', exact: true }).click()
        await expect(dialog).toHaveCount(0)
        const readsAtClose = state.listReads
        await page.waitForTimeout(6_000)
        expect(state.listReads).toBe(readsAtClose)
    })

    test('an ask waits with a spinner and the request line, and Cancel withdraws it', async ({ page }) => {
        const { dialog, state } = await openPlayWith(page, { ask: true })
        const status = dialog.getByRole('status')
        await expect(status).toHaveText('The player has been sent your join request. They will be given the message at their next death. Please wait…')
        await expect(status.locator('[data-play-with-spinner]')).toBeVisible()
        await expect(dialog.locator('[data-play-with-relation]')).toHaveText('You will get your own server to play this map together with them.')
        await expect(dialog.locator('[data-region], [data-region-server]')).toHaveCount(0)
        expect(await dialog.textContent()).not.toContain(';')
        await dialog.getByRole('button', { name: 'Cancel' }).click()
        await expect(dialog).toHaveCount(0)
        await expect.poll(() => state.asks.at(-1)).toBe('DELETE')
        expect(state.asks[0]).toBe('POST')
    })
})
