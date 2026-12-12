import { expect, test, type Page } from '@playwright/test'
import type { SyncMe } from '../app/utils/syncMe'
import { mockApi } from './sidebarRail'

const VIEWER = { id: '900000000000000000', alias: 'TestViewer' }
const ANN = { id: '900000000000000001', name: 'AmberFox' }
const BOB = { id: '900000000000000002', name: 'BasaltFox' }
const CAT = { id: '900000000000000003', name: 'CinderFox' }
const DAN = { id: '900000000000000004', name: 'DeltaFox' }
const EVE = { id: '900000000000000005', name: 'EmberFox' }
const FAY = { id: '900000000000000006', name: 'FableFox' }

const SERVER_ID = '00000000-0000-4000-c000-000000000001'

const person = (id: string, name: string, isSpectator = false) => ({
    id, name, alias: name, ping: 60, time: 300, team: 0, deaths: 0, is_spectator: isSpectator, active_title: null,
})

const row = (id: string, hostname: string, extra: Record<string, unknown>) => ({
    id, ip: '192.0.2.10', hostport: 7777, hostname, map_name: 'CTF-BT-TestSkyline', max_players: 12, player_count: 0, spectators: 0,
    players: [], ruleset: 'certified', region: 'Germany', tournament: false, password_protected: false, sync_group: null, ...extra,
})

const SERVERS = [
    row(SERVER_ID, '[UTBT.NET] - BunnyTrack Certified Server #1', {
        player_count: 2, spectators: 1, players: [person(ANN.id, ANN.name), person('900000000000000099', 'Stranger'), person(BOB.id, BOB.name, true)],
    }),
    row('00000000-0000-4000-c000-000000000002', '[UTBT.NET] - BunnyTrack Certified Server #2', {
        player_count: 1, players: [person('900000000000000098', 'Other')],
    }),
]

const START: SyncMe = {
    mode: 2,
    max_list: 100,
    friends: [
        { ...ANN, trusts_you: true, join: 'join', playing: { server_id: SERVER_ID, map_name: 'CTF-BT-TestSkyline', spectator: false } },
        { ...BOB, trusts_you: false, join: 'ask', playing: { server_id: SERVER_ID, map_name: 'CTF-BT-TestSkyline', spectator: true } },
        { ...CAT, trusts_you: false, join: null, playing: null },
    ],
    added_you: [DAN],
    blocked: [EVE],
}

interface Write {
    method: string
    path: string
    body: unknown
}

interface SyncServer {
    state: SyncMe
    writes: Write[]
    failNext: { status: number; message: string } | null
}

function applied(state: SyncMe, write: Write): SyncMe {
    const id = write.path.split('/').pop() ?? ''
    const named = [ANN, BOB, CAT, DAN, EVE, FAY].find(entry => entry.id === id) ?? { id, name: id }
    if (write.path === '/sync/me/mode') return { ...state, mode: (write.body as { mode: SyncMe['mode'] }).mode }
    if (write.path.startsWith('/sync/me/friends/')) {
        const friends = state.friends.filter(friend => friend.id !== id)
        return {
            ...state,
            friends: write.method === 'PUT' ? [...friends, { ...named, trusts_you: false, join: null, playing: null }] : friends,
            added_you: state.added_you.filter(entry => entry.id !== id),
        }
    }
    const blocked = state.blocked.filter(entry => entry.id !== id)
    return { ...state, blocked: write.method === 'PUT' ? [...blocked, named] : blocked }
}

async function serve(page: Page, { signedIn = true }: { signedIn?: boolean } = {}): Promise<SyncServer> {
    const sync: SyncServer = { state: START, writes: [], failNext: null }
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
            await route.fulfill({ json: { success: true, data: [{ id: FAY.id, alias: FAY.name, active_title: null }] } })
            return
        }
        if (path.startsWith('/v2/summary/user/')) {
            await route.fulfill({ json: { success: true, data: { profile: { alias: BOB.name } } } })
            return
        }
        await route.fallback()
    })
    return sync
}

const section = (page: Page, title: string) =>
    page.locator('section').filter({ has: page.getByRole('heading', { name: title, exact: true }) })

test('signed out, the Friends page asks you to sign in', async ({ page }) => {
    await serve(page, { signedIn: false })
    await page.goto('/friends')
    await expect(page.getByRole('heading', { name: 'Friends', level: 1 })).toBeVisible()
    await expect(page.getByText('Sign in to see your Friends')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Continue with Discord' })).toBeVisible()
    await expect(page.getByRole('radiogroup')).toHaveCount(0)
})

test('your setting saves at once and a failed write keeps the lists', async ({ page }) => {
    const sync = await serve(page)
    await page.goto('/friends')
    const group = page.getByRole('radiogroup', { name: 'Who can join you' })
    await expect(group.getByRole('radio', { name: /Ask/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByText('Saves at once and applies in game right away.')).toBeVisible()

    await group.getByRole('radio', { name: /Friends only/ }).click()
    await expect(group.getByRole('radio', { name: /Friends only/ })).toHaveAttribute('aria-checked', 'true')
    expect(sync.writes).toEqual([{ method: 'PUT', path: '/sync/me/mode', body: { mode: 3 } }])

    sync.failNext = { status: 503, message: "Friends can't be changed right now. Try again in a minute." }
    await group.getByRole('radio', { name: /Off/ }).click()
    await expect(section(page, 'Who can join you')).toContainText("Friends can't be changed right now. Try again in a minute.")
    await expect(group.getByRole('radio', { name: /Friends only/ })).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('list', { name: 'Friends' })).toContainText(ANN.name)
})

test('the lists show your friends, who added you and who you blocked, and change at once', async ({ page }) => {
    const sync = await serve(page)
    await page.goto('/friends')
    const friends = page.getByRole('list', { name: 'Friends' })
    await expect(friends).toContainText(ANN.name)
    await expect(page.getByText('Friends can join you without asking.')).toBeVisible()
    await expect(friends.locator(`[data-person="${ANN.id}"]`)).toContainText('Added you too')
    await expect(friends.locator(`[data-person="${ANN.id}"]`)).toContainText('Playing TestSkyline on Certified #1')
    await expect(friends.locator(`[data-person="${BOB.id}"]`)).toContainText('Spectating TestSkyline on Certified #1')
    await expect(friends.locator(`[data-person="${CAT.id}"]`)).toContainText('Not playing now')
    await expect(page.locator('[data-friend-join]')).toHaveCount(0)
    await expect(page.getByText("A blocked player isn't told.")).toBeVisible()

    await page.getByRole('button', { name: `Add ${DAN.name} back` }).click()
    await expect(friends).toContainText(DAN.name)
    await expect(page.getByText('Nobody else has added you yet.')).toBeVisible()

    await page.getByRole('button', { name: `Unblock ${EVE.name}` }).click()
    await expect(page.getByText("You haven't blocked anyone.")).toBeVisible()

    await page.getByRole('button', { name: `Remove ${CAT.name}` }).click()
    await expect(friends).toContainText(`Remove ${CAT.name} from Friends?`)
    await friends.locator(`[data-person="${CAT.id}"]`).getByRole('button', { name: 'Remove', exact: true }).click()
    await expect(friends).not.toContainText(CAT.name)

    await page.getByPlaceholder('Search players by name…').fill('Fable')
    await page.getByRole('button', { name: FAY.name }).click()
    await expect(friends).toContainText(FAY.name)

    expect(sync.writes.map(write => `${write.method} ${write.path}`)).toEqual([
        `PUT /sync/me/friends/${DAN.id}`,
        `DELETE /sync/me/blocks/${EVE.id}`,
        `DELETE /sync/me/friends/${CAT.id}`,
        `PUT /sync/me/friends/${FAY.id}`,
    ])
})

test('a full list shows its count and the error from the write', async ({ page }) => {
    const sync = await serve(page)
    sync.state = {
        ...START,
        friends: [...START.friends, ...Array.from({ length: 87 }, (_, i) => ({
            id: `80000000000000${String(i).padStart(4, '0')}`, name: `Filler${i}`, trusts_you: false, join: null, playing: null,
        }))],
    }
    await page.goto('/friends')
    await expect(page.locator('[data-friends-count]')).toHaveText('90 of 100')
    sync.failNext = { status: 409, message: 'Your Friends list is full.' }
    await page.getByRole('button', { name: `Add ${DAN.name} back` }).click()
    await expect(section(page, 'Added you')).toContainText('Your Friends list is full.')
})

test('a player profile has Add friend and Block', async ({ page }) => {
    const sync = await serve(page)
    await page.goto(`/players/${FAY.id}`)
    await page.getByRole('button', { name: 'Add friend' }).click()
    await expect(page.getByRole('button', { name: 'Remove friend' })).toBeVisible()
    await page.getByRole('button', { name: 'More player actions' }).click()
    await page.getByRole('menuitem', { name: 'Block' }).click()
    await page.getByRole('button', { name: 'More player actions' }).click()
    await expect(page.getByRole('menuitem', { name: 'Unblock' })).toBeVisible()
    expect(sync.writes.map(write => `${write.method} ${write.path}`)).toEqual([
        `PUT /sync/me/friends/${FAY.id}`,
        `PUT /sync/me/blocks/${FAY.id}`,
    ])
})

test('your own profile has no friend buttons', async ({ page }) => {
    await serve(page)
    await page.goto(`/players/${VIEWER.id}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('[data-profile-friend-actions]')).toHaveCount(0)
})

test.describe('the server browser', () => {
    test.skip(({ isMobile }) => isMobile, 'the table and the filter panel are desktop layout')

    test('marks servers with a friend and filters to them', async ({ page }) => {
        await serve(page)
        await page.goto('/servers')
        const table = page.getByRole('main').getByRole('table')
        const marked = table.locator('tbody > tr').filter({ has: page.locator('[data-friend-marker]') })
        await expect(marked).toHaveCount(1)
        await expect(marked.locator('[data-friend-marker]')).toContainText(`${ANN.name}, ${BOB.name}`)
        await expect(marked.getByRole('img', { name: '2 friends' })).toBeVisible()

        await page.getByRole('button', { name: 'Filters' }).click()
        await page.getByRole('checkbox', { name: 'Friends' }).check()
        await expect(table.locator('tbody > tr')).toHaveCount(1)
        await expect(page.getByRole('button', { name: 'Remove Friends filter On' })).toBeVisible()
    })

    test('signed out shows neither the marker nor the filter', async ({ page }) => {
        await serve(page, { signedIn: false })
        await page.goto('/servers')
        const table = page.getByRole('main').getByRole('table')
        await expect(table.locator('tbody > tr')).toHaveCount(2)
        await expect(page.locator('[data-friend-marker]')).toHaveCount(0)
        await page.getByRole('button', { name: 'Filters' }).click()
        await expect(page.getByRole('checkbox', { name: 'Synced' })).toBeVisible()
        await expect(page.getByRole('checkbox', { name: 'Friends' })).toHaveCount(0)
    })
})

test('on a 360 px phone the Friends page fits without scrolling sideways', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await serve(page)
    await page.goto('/friends')
    await expect(page.getByRole('list', { name: 'Friends' })).toContainText(ANN.name)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
})
