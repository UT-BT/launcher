import { devices, expect, test, type Page } from '@playwright/test'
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
    password_protected: false, sync_group: null, players: [], ...overrides,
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
    friends: [{ ...ANN, playing: { server_id: SERVERS[0].id, map_name: 'CTF-BT-TestSkyline', spectator: false } }],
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

const PLAY_BUTTONS = /^(Play|Play together|Ask to play|Not joinable|Watch|Play with .*|Watch .*)$/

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
        await expect(table.getByRole('img', { name: 'Friend', exact: true })).toHaveCount(1)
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
        await expect(table.getByRole('img', { name: 'Friend', exact: true })).toHaveCount(1)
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
        await expect(page.getByRole('img', { name: 'Friend', exact: true }).first()).toBeVisible()
        await expectNoPlayButtons(page)

        await page.locator('[data-friends-pill]').click()
        const sheet = page.locator('[data-modal-backdrop]').filter({ has: page.locator('[data-friends-dock-panel]') })
        await expect(sheet.getByRole('list', { name: 'Playing now' })).toContainText(ANN.name)
        await expectNoPlayButtons(page)
    })
})
