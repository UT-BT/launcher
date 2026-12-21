import path from 'path'
import { devices, expect, test, type Page } from '@playwright/test'
import type { SyncMe, SyncPerson } from '../app/utils/syncMe'
import { mockApi } from './sidebarRail'

const VIEWER = { id: '900000000000000000', alias: 'TestViewer' }
const ANN = { id: '900000000000000001', name: 'AmberFox' }
const BOB = { id: '900000000000000002', name: 'BasaltFox' }
const CAT = { id: '900000000000000003', name: 'CinderFox' }
const DAN = { id: '900000000000000004', name: 'DeltaFox' }
const EVE = { id: '900000000000000005', name: 'EmberFox' }
const FAY = { id: '900000000000000006', name: 'FableFox' }
const GIL = { id: '900000000000000007', name: 'GlacierFox' }
const HAL = { id: '900000000000000008', name: 'HarborFox' }
const IVY = { id: '900000000000000009', name: 'IvoryFox' }
const PEOPLE = [ANN, BOB, CAT, DAN, EVE, FAY, GIL, HAL, IVY]

const SERVER_ID = '00000000-0000-4000-c000-000000000001'

const SERVERS = [{
    id: SERVER_ID, ip: '192.0.2.10', hostport: 7777, hostname: '[UTBT.NET] - BunnyTrack Certified Server #1',
    map_name: 'CTF-BT-TestSkyline', max_players: 12, player_count: 1, spectators: 1, ruleset: 'certified', region: 'Germany',
    tournament: false, password_protected: false, sync_group: null,
    players: [ANN, BOB].map((entry, index) => ({
        id: entry.id, name: entry.name, alias: entry.name, ping: 60, time: 300, team: 0, deaths: 0, is_spectator: index === 1, active_title: null,
    })),
}]

const START: SyncMe = {
    mode: 2,
    max_list: 100,
    friends: [
        { ...ANN, playing: { server_id: SERVER_ID, map_name: 'CTF-BT-TestSkyline', spectator: false }, online: true },
        { ...BOB, playing: { server_id: SERVER_ID, map_name: 'CTF-BT-TestSkyline', spectator: true }, online: false },
        { ...IVY, playing: null, online: true },
        { ...CAT, playing: null, online: false },
    ],
    requests: { received: [DAN, HAL], sent: [GIL] },
    blocked: [EVE],
    joinable: [],
}

interface Write {
    method: string
    path: string
    body: unknown
}

interface SyncServer {
    state: SyncMe
    writes: Write[]
    heartbeats: string[]
    failNext: { status: number; message: string } | null
}

const without = (rows: SyncPerson[], id: string) => rows.filter(row => row.id !== id)

function applied(state: SyncMe, write: Write): SyncMe {
    if (write.path === '/sync/me/mode') return { ...state, mode: (write.body as { mode: SyncMe['mode'] }).mode }
    const id = write.path.split('/').pop() ?? ''
    const named = PEOPLE.find(entry => entry.id === id) ?? { id, name: id }
    const dropped: SyncMe = {
        ...state,
        friends: state.friends.filter(friend => friend.id !== id),
        requests: { received: without(state.requests.received, id), sent: without(state.requests.sent, id) },
    }
    if (write.path.startsWith('/sync/me/blocks/')) {
        return write.method === 'PUT'
            ? { ...dropped, blocked: [...without(state.blocked, id), named] }
            : { ...state, blocked: without(state.blocked, id) }
    }
    if (write.method === 'DELETE') return dropped
    if (state.requests.received.some(entry => entry.id === id)) {
        return { ...dropped, friends: [...dropped.friends, { ...named, playing: null, online: false }] }
    }
    return { ...dropped, requests: { ...dropped.requests, sent: [...dropped.requests.sent, named] } }
}

async function serve(page: Page, { signedIn = true }: { signedIn?: boolean } = {}): Promise<SyncServer> {
    const sync: SyncServer = { state: START, writes: [], heartbeats: [], failNext: null }
    await page.addInitScript(({ signedIn, viewer }) => {
        localStorage.setItem('utbt:analyticsConsent:v1', 'denied')
        localStorage.setItem('utbt:serversPageTutorial:v1', JSON.stringify({ seen: true, version: 1 }))
        if (!signedIn) return
        localStorage.setItem('utbt:webAuth:v1', JSON.stringify({
            discordId: viewer.id,
            username: 'testviewer',
            avatar: '',
            accessToken: 'friends-token',
            refreshToken: 'friends-refresh',
            expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        }))
    }, { signedIn, viewer: VIEWER })
    await mockApi(page)
    await page.route(/https:\/\/(api|gateway)\.utbt\.net\/.*/, async route => {
        const request = route.request()
        const url = new URL(request.url())
        const path = url.pathname.replace(/\/$/, '')
        if (url.hostname === 'gateway.utbt.net') {
            await route.fulfill({ json: path === '/server-info' ? SERVERS : [] })
            return
        }
        if (path === '/sync/me/online') {
            sync.heartbeats.push(request.method())
            await route.fulfill({ status: 204, headers: { 'Cache-Control': 'no-store' } })
            return
        }
        if (path === '/sync/me' || path.startsWith('/sync/me/')) {
            if (request.headers().authorization !== 'Bearer friends-token') {
                await route.fulfill({ status: 401, json: { success: false, reason: 'Unauthorized' } })
                return
            }
            if (request.method() !== 'GET') {
                const write = { method: request.method(), path, body: request.postDataJSON() }
                sync.writes.push(write)
                if (sync.failNext) {
                    const { status, message } = sync.failNext
                    sync.failNext = null
                    await route.fulfill({ status, json: { message } })
                    return
                }
                sync.state = applied(sync.state, write)
            }
            await route.fulfill({ json: sync.state, headers: { 'Cache-Control': 'no-store' } })
            return
        }
        if (path === '/users/me') {
            await route.fulfill({ json: { success: true, data: { ...VIEWER, utbt_role: 1, twitch_url: null } } })
            return
        }
        if (path === '/user_state') {
            await route.fulfill({ json: { success: true, data: { state: {}, seen: {}, updated_at: null } } })
            return
        }
        if (path === '/v2/players') {
            const rows = [ANN, DAN, EVE, FAY, GIL].map(entry => ({ id: entry.id, alias: entry.name, active_title: null }))
            await route.fulfill({ json: { success: true, data: rows } })
            return
        }
        if (path.startsWith('/v2/summary/user/')) {
            const id = path.split('/').pop()
            const alias = PEOPLE.find(entry => entry.id === id)?.name ?? VIEWER.alias
            await route.fulfill({ json: { success: true, data: { profile: { alias } } } })
            return
        }
        await route.fallback()
    })
    return sync
}

const pill = (page: Page) => page.locator('[data-friends-pill]')
const card = (page: Page) => page.locator('[data-friends-card]')
const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${name}`) })
const writesOf = (sync: SyncServer) => sync.writes.map(write => `${write.method} ${write.path}`)

test.describe('desktop', () => {
    test.skip(({ isMobile }) => isMobile, 'the card is the desktop layout; phones get the sheet below')

    test('signed out shows no dock', async ({ page }) => {
        await serve(page, { signedIn: false })
        await page.goto('/servers')
        await expect(page.getByRole('main').getByRole('table').first()).toBeVisible()
        await expect(pill(page)).toHaveCount(0)
        await expect(card(page)).toHaveCount(0)
    })

    test('the pill shows who is playing and the requests you received', async ({ page }) => {
        await serve(page)
        await page.goto('/servers')
        await expect(pill(page)).toBeVisible()
        await expect(pill(page)).toHaveAccessibleName('Friends, 2 playing, 2 requests')
        await expect(pill(page).locator('[data-pill-playing]')).toHaveText('2 playing')
        await expect(pill(page).locator('[data-pill-badge]')).toHaveText('2')
        const box = await pill(page).boundingBox()
        const viewport = page.viewportSize()!
        expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width)
        expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height)
    })

    test('the card lists friends playing, online and offline, and each row acts', async ({ page }) => {
        const sync = await serve(page)
        await page.goto('/servers')
        await pill(page).click()
        await expect(card(page)).toBeVisible()
        await expect(card(page).locator('[data-dock-summary]')).toHaveText('2 playing · 1 online · 4 friends')

        const box = await card(page).boundingBox()
        expect(box!.y).toBeGreaterThanOrEqual(0)
        expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height)

        const playing = card(page).getByRole('list', { name: 'Playing now' })
        await expect(playing.locator(`[data-person="${ANN.id}"]`)).toContainText('TestSkyline')
        await expect(playing.locator(`[data-person="${ANN.id}"]`)).not.toContainText('Certified')
        await expect(playing.locator(`[data-person="${BOB.id}"]`)).toContainText('TestSkyline')
        await expect(card(page).getByRole('list', { name: 'Online' }).locator(`[data-person="${IVY.id}"]`)).toContainText('In the launcher')
        await expect(card(page).getByRole('list', { name: 'Offline' })).toContainText(CAT.name)
        await expect(card(page).getByRole('list', { name: 'Offline' })).not.toContainText('In the launcher')

        await card(page).getByRole('button', { name: `More actions for ${CAT.name}` }).click()
        await page.getByRole('menuitem', { name: 'Remove friend' }).click()
        await expect(card(page)).toContainText(`Remove ${CAT.name} from Friends?`)
        await card(page).locator(`[data-person="${CAT.id}"]`).getByRole('button', { name: 'Remove', exact: true }).click()
        await expect(card(page)).not.toContainText(CAT.name)

        await card(page).getByRole('button', { name: `More actions for ${BOB.name}` }).click()
        await page.getByRole('menuitem', { name: 'Block' }).click()
        await card(page).locator(`[data-person="${BOB.id}"]`).getByRole('button', { name: 'Block', exact: true }).click()
        await expect(card(page).locator('[data-dock-summary]')).toHaveText('1 playing · 1 online · 2 friends')

        expect(writesOf(sync)).toEqual([`DELETE /sync/me/friends/${CAT.id}`, `PUT /sync/me/blocks/${BOB.id}`])

        await card(page).getByRole('button', { name: 'Collapse Friends' }).click()
        await expect(card(page)).toHaveCount(0)
        await expect(pill(page)).toBeFocused()
    })

    test('requests are accepted, declined, blocked or cancelled, and blocks undone', async ({ page }) => {
        const sync = await serve(page)
        await page.goto('/servers')
        await pill(page).click()
        await tab(page, 'Requests').click()
        await expect(card(page)).toContainText("They aren't told if you decline or block.")
        await expect(card(page).getByRole('list', { name: 'Sent' })).toContainText('Waiting for them to accept')

        await card(page).getByRole('button', { name: `Accept ${DAN.name}` }).click()
        await expect(card(page).getByRole('list', { name: 'Received' })).not.toContainText(DAN.name)
        await card(page).getByRole('button', { name: `Block ${HAL.name}` }).click()
        await expect(card(page)).toContainText('No requests right now.')
        await card(page).getByRole('button', { name: `Cancel the request to ${GIL.name}` }).click()
        await expect(card(page)).toContainText("You haven't sent any requests.")

        await tab(page, 'Blocked').click()
        await expect(card(page)).toContainText("A blocked player isn't told.")
        await card(page).getByRole('button', { name: `Unblock ${EVE.name}` }).click()
        await expect(card(page).getByRole('list', { name: 'Blocked' })).not.toContainText(EVE.name)

        await tab(page, 'Friends').click()
        await expect(card(page).getByRole('list', { name: 'Offline' })).toContainText(DAN.name)

        expect(writesOf(sync)).toEqual([
            `PUT /sync/me/friends/${DAN.id}`,
            `PUT /sync/me/blocks/${HAL.id}`,
            `DELETE /sync/me/friends/${GIL.id}`,
            `DELETE /sync/me/blocks/${EVE.id}`,
        ])
    })

    test('declining sends the delete, and a failed write shows its message and keeps the lists', async ({ page }) => {
        const sync = await serve(page)
        await page.goto('/servers')
        await pill(page).click()
        await tab(page, 'Requests').click()
        sync.failNext = { status: 503, message: "Friends can't be changed right now. Try again in a minute." }
        await card(page).getByRole('button', { name: `Decline ${DAN.name}` }).click()
        await expect(card(page).getByRole('alert')).toHaveText("Friends can't be changed right now. Try again in a minute.")
        await expect(card(page).getByRole('list', { name: 'Received' })).toContainText(DAN.name)
        await card(page).getByRole('button', { name: `Decline ${DAN.name}` }).click()
        await expect(card(page).getByRole('list', { name: 'Received' })).not.toContainText(DAN.name)
        await expect(card(page).getByRole('alert')).toHaveCount(0)
        expect(writesOf(sync)).toEqual([`DELETE /sync/me/friends/${DAN.id}`, `DELETE /sync/me/friends/${DAN.id}`])
    })

    test('add by name labels each result by your relation and sends a request', async ({ page }) => {
        const sync = await serve(page)
        await page.goto('/servers')
        await pill(page).click()
        await card(page).getByRole('textbox', { name: 'Add a friend by name' }).fill('Fox')
        const results = card(page).getByRole('list', { name: 'Players found' })
        const relation = (id: string) => results.locator(`[data-search-result="${id}"] [data-relation-button]`)
        await expect(relation(FAY.id)).toHaveText('Add')
        await expect(relation(DAN.id)).toHaveText('Accept')
        await expect(relation(GIL.id)).toHaveText('Requested')
        await expect(relation(ANN.id)).toHaveText('Friends')
        await expect(relation(EVE.id)).toHaveText('Blocked')
        await expect(relation(GIL.id)).toBeDisabled()

        await results.getByRole('button', { name: `Add ${FAY.name}` }).click()
        await expect(relation(FAY.id)).toHaveText('Requested')
        await results.getByRole('button', { name: `Accept ${DAN.name}` }).click()
        await expect(relation(DAN.id)).toHaveText('Friends')
        expect(writesOf(sync)).toEqual([`PUT /sync/me/friends/${FAY.id}`, `PUT /sync/me/friends/${DAN.id}`])
    })

    test('every add-by-name result has a visible Block beside its relation, which reads Unblock once you block them', async ({ page }) => {
        const sync = await serve(page)
        await page.goto('/servers')
        await pill(page).click()
        await card(page).getByRole('textbox', { name: 'Add a friend by name' }).fill('Fox')
        const results = card(page).getByRole('list', { name: 'Players found' })
        const result = (id: string) => results.locator(`[data-search-result="${id}"]`)
        const block = (id: string) => result(id).locator('[data-block-button]')
        for (const person of [FAY, DAN, GIL, ANN]) {
            await expect(block(person.id)).toBeVisible()
            await expect(block(person.id)).toHaveText('Block')
            await expect(result(person.id).locator('[data-relation-button]')).toBeVisible()
        }
        await expect(block(EVE.id)).toHaveText('Unblock')

        await results.getByRole('button', { name: `Block ${FAY.name}` }).click()
        await expect(block(FAY.id)).toHaveText('Unblock')
        await expect(result(FAY.id).locator('[data-relation-button]')).toHaveText('Blocked')

        await results.getByRole('button', { name: `Block ${DAN.name}` }).click()
        await expect(block(DAN.id)).toHaveText('Unblock')

        await results.getByRole('button', { name: `Block ${ANN.name}` }).click()
        await expect(result(ANN.id)).toContainText(`Block ${ANN.name}? They aren't told.`)
        expect(writesOf(sync)).toEqual([`PUT /sync/me/blocks/${FAY.id}`, `PUT /sync/me/blocks/${DAN.id}`])
        await result(ANN.id).getByRole('button', { name: 'Block', exact: true }).click()
        await expect(block(ANN.id)).toHaveText('Unblock')
        await expect(result(ANN.id)).not.toContainText("They aren't told.")

        await results.getByRole('button', { name: `Unblock ${EVE.name}` }).click()
        await expect(block(EVE.id)).toHaveText('Block')
        await expect(result(EVE.id).locator('[data-relation-button]')).toHaveText('Add')

        sync.failNext = { status: 503, message: "Friends can't be changed right now. Try again in a minute." }
        await results.getByRole('button', { name: `Block ${GIL.name}` }).click()
        await expect(card(page).getByRole('alert')).toHaveText("Friends can't be changed right now. Try again in a minute.")
        await expect(block(GIL.id)).toHaveText('Block')
        await expect(result(GIL.id).locator('[data-relation-button]')).toHaveText('Requested')

        expect(writesOf(sync)).toEqual([
            `PUT /sync/me/blocks/${FAY.id}`, `PUT /sync/me/blocks/${DAN.id}`, `PUT /sync/me/blocks/${ANN.id}`,
            `DELETE /sync/me/blocks/${EVE.id}`, `PUT /sync/me/blocks/${GIL.id}`,
        ])
        await expect(card(page).locator('[data-dock-summary]')).toHaveText('1 playing · 1 online · 3 friends')
        await tab(page, 'Requests').click()
        await expect(card(page).getByRole('list', { name: 'Received' })).not.toContainText(DAN.name)
        await tab(page, 'Blocked').click()
        await expect(card(page).getByRole('list', { name: 'Blocked' })).toHaveText(new RegExp(`${FAY.name}.*${DAN.name}.*${ANN.name}`))
    })

    test('the Blocked tab has its own Block a player search', async ({ page }) => {
        const sync = await serve(page)
        await page.goto('/servers')
        await pill(page).click()
        await tab(page, 'Blocked').click()
        const search = card(page).getByRole('textbox', { name: 'Block a player' })
        await expect(search).toBeVisible()
        await search.fill('Fox')
        const results = card(page).getByRole('list', { name: 'Players to block' })
        await expect(results.locator('[data-search-result]')).toHaveCount(5)
        await expect(results.locator('[data-relation-button]')).toHaveCount(0)
        await expect(results.locator(`[data-search-result="${EVE.id}"] [data-block-button]`)).toHaveText('Unblock')

        await results.getByRole('button', { name: `Block ${FAY.name}` }).click()
        const blocked = card(page).getByRole('list', { name: 'Blocked' })
        await expect(blocked).toContainText(FAY.name)
        await expect(results.locator(`[data-search-result="${FAY.id}"] [data-block-button]`)).toHaveText('Unblock')

        await results.getByRole('button', { name: `Unblock ${EVE.name}` }).click()
        await expect(blocked).not.toContainText(EVE.name)
        expect(writesOf(sync)).toEqual([`PUT /sync/me/blocks/${FAY.id}`, `DELETE /sync/me/blocks/${EVE.id}`])
    })

    test('the gear opens Settings › Friends, which saves at once and opens the dock on Blocked', async ({ page }) => {
        const sync = await serve(page)
        await page.goto('/servers')
        await pill(page).click()
        await card(page).getByRole('button', { name: 'Sync Privacy' }).click()
        const settings = page.locator('[data-modal-backdrop]').filter({ has: page.getByRole('heading', { name: 'Settings', level: 3 }) })
        await expect(settings.getByRole('heading', { name: 'Friends', level: 2 })).toBeVisible()
        await expect(card(page)).toHaveCount(0)
        await expect(settings.getByRole('heading', { name: 'Sync Privacy' })).toBeVisible()
        await expect(page.getByText(/who can join you/i)).toHaveCount(0)

        const group = settings.getByRole('radiogroup', { name: 'Sync Privacy' })
        const line = settings.locator('[data-mode-line]')
        await expect(group.getByRole('radio', { name: /^Ask/ })).toHaveAttribute('aria-checked', 'true')
        await expect(line).toHaveText('Friends join you straight away. Anyone else asks, and you see it between runs.')

        await group.getByRole('radio', { name: /^Friends only/ }).click()
        await expect(group.getByRole('radio', { name: /^Friends only/ })).toHaveAttribute('aria-checked', 'true')
        await expect(line).toHaveText('Only your friends see you in the group, and they join you straight away.')
        await group.getByRole('radio', { name: /^Open/ }).click()
        await expect(line).toHaveText('Anyone in your synced group joins you straight away.')

        sync.failNext = { status: 503, message: "Friends can't be changed right now. Try again in a minute." }
        await group.getByRole('radio', { name: /^Off/ }).click()
        await expect(settings.getByRole('alert')).toHaveText("Friends can't be changed right now. Try again in a minute.")
        await expect(group.getByRole('radio', { name: /^Open/ })).toHaveAttribute('aria-checked', 'true')
        await expect(line).toHaveText('Anyone in your synced group joins you straight away.')

        expect(sync.writes.map(write => write.body)).toEqual([{ mode: 3 }, { mode: 1 }, { mode: 4 }])

        await expect(settings.locator('[data-blocked-count]')).toHaveText('You block 1 player.')
        await settings.getByRole('button', { name: 'Manage in Friends' }).click()
        await expect(settings).toHaveCount(0)
        await expect(tab(page, 'Blocked')).toHaveAttribute('aria-selected', 'true')
        await expect(card(page).getByRole('list', { name: 'Blocked' })).toContainText(EVE.name)
    })

    test('a friend in the launcher sits between playing and offline, moves to Offline once the service says so, and the website sends no heartbeat', async ({ page }) => {
        const sync = await serve(page)
        await page.goto('/servers')
        await pill(page).click()
        const sections = card(page).getByRole('tabpanel').locator('h3')
        await expect(sections).toHaveText(['Playing now', 'Online', 'Offline'])
        await expect(card(page).getByRole('list', { name: 'Online' }).locator('[data-person]')).toHaveCount(1)
        await expect(card(page).locator(`[data-person="${IVY.id}"] [data-person-line]`)).toHaveText('In the launcher')

        sync.state = { ...sync.state, friends: sync.state.friends.map(friend => friend.id === IVY.id ? { ...friend, online: false } : friend) }
        await card(page).getByRole('button', { name: `More actions for ${CAT.name}` }).click()
        await page.getByRole('menuitem', { name: 'Remove friend' }).click()
        await card(page).locator(`[data-person="${CAT.id}"]`).getByRole('button', { name: 'Remove', exact: true }).click()

        await expect(card(page).getByRole('list', { name: 'Online' })).toHaveCount(0)
        await expect(card(page).getByRole('list', { name: 'Offline' })).toContainText(IVY.name)
        await expect(card(page).locator(`[data-person="${IVY.id}"] [data-person-line]`)).toHaveCount(0)
        await expect(card(page).locator('[data-dock-summary]')).toHaveText('2 playing · 3 friends')
        expect(writesOf(sync)).toEqual([`DELETE /sync/me/friends/${CAT.id}`])
        expect(sync.heartbeats).toEqual([])
    })

    test('the old /friends link lands on Home with the dock open', async ({ page }) => {
        await serve(page)
        await page.goto('/friends')
        await expect(card(page)).toBeVisible()
        await expect(page).toHaveURL(/\/$/)
        await expect(page.getByRole('navigation').getByRole('button', { name: 'Friends', exact: true })).toHaveCount(0)
    })

    test('a profile offers the button for your relation and Block', async ({ page }) => {
        const sync = await serve(page)
        await page.goto(`/players/${FAY.id}`)
        const actions = page.locator('[data-profile-friend-actions]')
        await actions.getByRole('button', { name: 'Add friend' }).click()
        await expect(actions).toHaveAttribute('data-relation', 'sent')
        await expect(actions).toContainText('Requested')
        await actions.getByRole('button', { name: 'Cancel request' }).click()
        await expect(actions).toHaveAttribute('data-relation', 'none')

        await page.goto(`/players/${DAN.id}`)
        await actions.getByRole('button', { name: 'Accept request' }).click()
        await expect(actions).toHaveAttribute('data-relation', 'friends')
        await expect(actions.getByRole('button', { name: 'Remove friend' })).toBeVisible()
        await actions.getByRole('button', { name: 'More player actions' }).click()
        await page.getByRole('menuitem', { name: 'Block' }).click()
        await expect(actions).toHaveAttribute('data-relation', 'blocked')
        await actions.getByRole('button', { name: 'More player actions' }).click()
        await expect(page.getByRole('menuitem', { name: 'Unblock' })).toBeVisible()

        expect(writesOf(sync)).toEqual([
            `PUT /sync/me/friends/${FAY.id}`,
            `DELETE /sync/me/friends/${FAY.id}`,
            `PUT /sync/me/friends/${DAN.id}`,
            `PUT /sync/me/blocks/${DAN.id}`,
        ])
    })

    test('your own profile has no friend buttons', async ({ page }) => {
        await serve(page)
        await page.goto(`/players/${VIEWER.id}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await expect(page.locator('[data-profile-friend-actions]')).toHaveCount(0)
    })

    test('the server list marks a friend with the Friend icon after their name', async ({ page }) => {
        await serve(page)
        await page.goto('/servers')
        const marked = page.getByRole('main').getByRole('table').locator('tbody > tr').filter({ has: page.getByRole('img', { name: 'Friend' }) })
        await expect(marked).toHaveCount(1)
        await expect(marked.locator('[data-server-player]')).toHaveText(new RegExp(`^${ANN.name}\\s*1/12$`))
        await expect(page.locator('[data-friend-join]')).toHaveCount(0)
    })
})

const FRIEND_ROWS_HARNESS = `/@fs/${path.resolve(__dirname, 'friendRowsHarness.html').replace(/\\/g, '/').replace(/^\/+/, '')}`

interface FriendRowsCalls {
    played: string[]
    watched: string[]
    launches: { kind: 'launch' | 'switch'; ip: string; port: number; asSpectator: boolean; follow: string | null }[]
    ini: string[]
}

const friendRowsCalls = (page: Page) =>
    page.evaluate(() => (window as unknown as { friendRowsHarness: FriendRowsCalls }).friendRowsHarness)

const GATEWAY_SERVERS = [
    { id: 's1', ip: '192.0.2.1', hostport: 7777, hostname: 'Server 1', map_name: 'CTF-BT-TestSkyline', players: [{ id: ANN.id, name: ANN.name, is_spectator: false }] },
    { id: 's2', ip: '192.0.2.2', hostport: 7777, hostname: 'Server 2', map_name: 'CTF-BT-TestHarbor', players: [{ id: BOB.id, name: BOB.name, is_spectator: false }] },
]

async function openFriendRows(page: Page, game: 'open' | 'closed' = 'closed') {
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, async route => {
        const url = new URL(route.request().url())
        if (url.hostname === 'gateway.utbt.net' && url.pathname.replace(/\/$/, '') === '/server-info') {
            await route.fulfill({ json: GATEWAY_SERVERS })
            return
        }
        await route.abort()
    })
    await page.goto(`${FRIEND_ROWS_HARNESS}?game=${game}`)
}

test.describe('dock rows on the desktop app', () => {
    test.skip(({ isMobile }) => isMobile, 'the desktop app only')

    test('a friend you can join gets Play, and one you cannot gets Not joinable, disabled with its reason, behind Watch', async ({ page }) => {
        await openFriendRows(page)
        const playing = page.getByRole('list', { name: 'Playing now' })
        await expect(playing).toBeVisible()

        const amber = playing.locator(`[data-person="${ANN.id}"]`)
        await expect(amber.getByRole('button', { name: `Play with ${ANN.name}` })).toBeEnabled()
        await amber.getByRole('button', { name: `Play with ${ANN.name}` }).click()
        expect((await friendRowsCalls(page)).played).toEqual([ANN.id])

        const basalt = playing.locator(`[data-person="${BOB.id}"]`)
        await expect(basalt.locator('[data-split-action]')).toHaveAttribute('data-split-action', 'watch')
        await expect(basalt.getByRole('button', { name: `Watch ${BOB.name}` })).toBeEnabled()
        await expect(basalt.getByRole('button', { name: /^(Play|Not joinable)/ })).toHaveCount(0)
        await basalt.getByRole('button', { name: `Join options for ${BOB.name}` }).click()
        const notJoinable = page.getByRole('menuitem', { name: /^Not joinable/ })
        await expect(notJoinable).toHaveAttribute('aria-disabled', 'true')
        await expect(notJoinable).toContainText('Nobody here can be joined right now.')
        await notJoinable.click({ force: true })
        await expect(page.getByRole('menuitem', { name: `Watch ${BOB.name}` })).toBeEnabled()
        await page.getByRole('menuitem', { name: `Watch ${BOB.name}` }).click()
        await expect.poll(async () => (await friendRowsCalls(page)).launches).toEqual([
            { kind: 'launch', ip: '192.0.2.2', port: 7777, asSpectator: false, follow: BOB.id },
        ])
        expect(await friendRowsCalls(page)).toMatchObject({ played: [ANN.id], watched: [BOB.id], ini: ['User.ini [DefaultPlayer] OverrideClass=Botpack.CHSpectator'] })
    })

    test('Watch on a friend moves the open game to their server as a spectator that views them', async ({ page }) => {
        await openFriendRows(page, 'open')
        const basalt = page.getByRole('list', { name: 'Playing now' }).locator(`[data-person="${BOB.id}"]`)
        await basalt.getByRole('button', { name: `Watch ${BOB.name}` }).click()
        await expect.poll(async () => (await friendRowsCalls(page)).launches).toEqual([
            { kind: 'switch', ip: '192.0.2.2', port: 7777, asSpectator: true, follow: BOB.id },
        ])
        expect((await friendRowsCalls(page)).ini).toEqual([])
    })
})

test.describe('on a phone', () => {
    const { defaultBrowserType: _browser, ...pixel } = devices['Pixel 7']
    test.use(pixel)

    test('the pill sits above the tab bar and opens a sheet whose rows open profiles', async ({ page }) => {
        const sync = await serve(page)
        await page.goto('/servers')
        const tabBar = page.getByRole('navigation', { name: 'Tab bar' })
        await expect(pill(page)).toBeVisible()
        await expect(tabBar).toBeVisible()
        const pillBox = (await pill(page).boundingBox())!
        const barBox = (await tabBar.boundingBox())!
        expect(pillBox.y + pillBox.height).toBeLessThanOrEqual(barBox.y)

        await pill(page).click()
        const sheet = page.locator('[data-modal-backdrop]').filter({ has: page.locator('[data-friends-dock-panel]') })
        await expect(sheet).toBeVisible()
        await expect(sheet.locator('[data-dock-summary]')).toHaveText('2 playing · 1 online · 4 friends')
        await expect(sheet.getByRole('list', { name: 'Online' })).toContainText('In the launcher')
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow).toBeLessThanOrEqual(1)

        await tab(page, 'Requests').click()
        await sheet.getByRole('button', { name: `Accept ${DAN.name}` }).click()
        await expect(sheet.getByRole('list', { name: 'Received' })).not.toContainText(DAN.name)

        await tab(page, 'Friends').click()
        await sheet.locator(`[data-person="${ANN.id}"]`).getByText(ANN.name).click()
        await expect(page).toHaveURL(new RegExp(`/players/${ANN.id}$`))
        await expect(sheet).toHaveCount(0)
        await expect(page.locator('[data-friend-join]')).toHaveCount(0)
        expect(writesOf(sync)).toEqual([`PUT /sync/me/friends/${DAN.id}`])
    })

    test('search results keep Block visible beside their relation, inside the sheet and big enough for a finger', async ({ page }) => {
        await serve(page)
        await page.goto('/servers')
        await pill(page).click()
        const sheet = page.locator('[data-modal-backdrop]').filter({ has: page.locator('[data-friends-dock-panel]') })
        await sheet.getByRole('textbox', { name: 'Add a friend by name' }).fill('Fox')
        const results = sheet.getByRole('list', { name: 'Players found' })
        await expect(results.locator('[data-search-result]')).toHaveCount(5)
        const width = page.viewportSize()!.width
        for (const button of await results.locator('[data-relation-button], [data-block-button]').all()) {
            await expect(button).toBeVisible()
            const box = (await button.boundingBox())!
            expect(box.height).toBeGreaterThanOrEqual(44)
            expect(box.x + box.width).toBeLessThanOrEqual(width)
        }
        await tab(page, 'Blocked').click()
        await expect(sheet.getByRole('textbox', { name: 'Block a player' })).toBeVisible()
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow).toBeLessThanOrEqual(1)
    })

    test('Settings › Friends fits a phone and its controls fit a finger', async ({ page }) => {
        await serve(page)
        await page.goto('/servers')
        await pill(page).click()
        await page.getByRole('button', { name: 'Sync Privacy' }).click()
        const group = page.getByRole('radiogroup', { name: 'Sync Privacy' })
        await expect(group).toBeVisible()
        for (const control of [...await group.getByRole('radio').all(), page.getByRole('button', { name: 'Manage in Friends' })]) {
            const box = (await control.boundingBox())!
            expect(box.height).toBeGreaterThanOrEqual(44)
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        expect(overflow).toBeLessThanOrEqual(1)
    })
})
