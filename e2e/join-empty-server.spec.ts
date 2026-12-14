import path from 'path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import type { SyncMe } from '../app/utils/syncMe'
import { horizontalOverflow } from './layout'

const HARNESS = `/@fs/${path.resolve(__dirname, 'joinEmptyHarness.html').replace(/\\/g, '/').replace(/^\/+/, '')}`

const server = (id: string, n: number, region: string, overrides: Record<string, unknown> = {}) => ({
    id, ip: `192.0.2.${n}`, hostport: 7700 + n,
    hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (${region})`, map_name: `CTF-BT-Map${n}`,
    max_players: 1, player_count: 0, spectators: 0, ruleset: 'certified', region, tournament: false,
    password_protected: false, sync_group: null, players: [], ...overrides,
})

const SERVERS = [
    server('de-1', 1, 'Germany'),
    server('de-2', 2, 'Germany'),
    server('de-duel', 3, 'Germany', { tournament: true, max_players: 2, hostname: '[UTBT.NET] - BunnyTrack Duel Server #3 (Germany)' }),
    server('de-locked', 4, 'Germany', { password_protected: true }),
    server('de-casual', 5, 'Germany', { ruleset: 'casual', max_players: 12, hostname: '[UTBT.NET] - BunnyTrack Casual Server #5 (Germany)' }),
    server('pl-1', 6, 'Poland'),
    server('de-busy', 7, 'Germany', {
        player_count: 1,
        players: [{ id: '31', name: 'SoloRunner', alias: 'SoloRunner', ping: 60, time: 300, team: 0, deaths: 0, is_spectator: false, active_title: null }],
    }),
    server('de-group', 8, 'Germany', { sync_group: { id: 3, map_name: 'CTF-BT-Map8', member_count: 2 } }),
]

const SYNC_ME: SyncMe = {
    mode: 2, max_list: 100, friends: [], requests: { received: [], sent: [] }, blocked: [], joinable: [],
}

interface Calls {
    launches: { kind: 'launch' | 'switch'; ip: string; port: number; asSpectator: boolean; syncJoin: string | null; syncHold: string | null }[]
    ini: string[]
    closed: number
}

async function openWindow(page: Page, { game = 'closed', random = 0, token = null, favorites = [], saveFails = false }: {
    game?: 'open' | 'closed'
    random?: number
    token?: string | null
    favorites?: string[]
    saveFails?: boolean
} = {}) {
    const state = { listReads: 0, saved: [] as unknown[], holds: 0 }
    let mode = SYNC_ME.mode
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, async route => {
        const request = route.request()
        const url = new URL(request.url())
        const path = url.pathname.replace(/\/$/, '')
        if (url.hostname === 'gateway.utbt.net' && path === '/server-info') {
            state.listReads += 1
            await route.fulfill({ json: SERVERS })
            return
        }
        if (url.hostname !== 'api.utbt.net') {
            await route.abort()
            return
        }
        if (path === '/sync/me') {
            await route.fulfill({ json: { ...SYNC_ME, mode }, headers: { 'Cache-Control': 'no-store' } })
            return
        }
        if (path === '/sync/me/mode' && request.method() === 'PUT') {
            state.saved.push(request.postDataJSON())
            if (saveFails) {
                await route.fulfill({ status: 500, json: { error: 'internal' } })
                return
            }
            mode = (request.postDataJSON() as { mode: SyncMe['mode'] }).mode
            await route.fulfill({ json: { ...SYNC_ME, mode } })
            return
        }
        if (path.startsWith('/sync/me/holds')) state.holds += 1
        await route.abort()
    })
    const query = new URLSearchParams({ game, random: String(random), favorites: favorites.join(',') })
    if (token) query.set('token', token)
    await page.goto(`${HARNESS}?${query}`)
    const button = page.getByRole('button', { name: 'Join empty server' })
    await expect(page.locator('[data-free-now]')).toHaveText('6 servers free right now')
    await button.click()
    const dialog = page.locator('[data-modal-backdrop]').filter({ has: page.getByRole('heading', { name: 'Join empty server' }) })
    await expect(dialog).toBeVisible()
    return { dialog, state }
}

const calls = (page: Page) => page.evaluate(() => (window as unknown as { joinEmptyHarness: Calls }).joinEmptyHarness)

const rowsOf = (dialog: Locator, attribute: string) =>
    dialog.locator(`[${attribute}]`).evaluateAll((rows, name) => rows.map(row =>
        `${row.getAttribute(name)}${row.querySelector('input')?.checked ? '*' : ''} ${(row as HTMLElement).innerText.replace(/\s+/g, ' ').trim()}`), attribute)

test.describe('Join empty server', () => {
    test.skip(({ isMobile }) => isMobile, 'the window is desktop only')

    test('through a region: counts the free certified servers per region, picks one at random and starts the game on it', async ({ page }) => {
        const { dialog, state } = await openWindow(page, { random: 0.5 })
        await expect(dialog.locator('[data-region]')).toHaveCount(2)
        expect(await rowsOf(dialog, 'data-region')).toEqual(['germany* Germany 2 free', 'poland Poland 1 free'])
        await expect.poll(() => state.listReads).toBeGreaterThanOrEqual(2)
        await expect(dialog.locator('[data-join-empty-privacy]')).toHaveCount(0)
        await dialog.getByRole('button', { name: 'Join', exact: true }).click()
        await expect(dialog).toHaveCount(0)
        const done = await calls(page)
        expect(done.launches).toEqual([{ kind: 'launch', ip: '192.0.2.2', port: 7702, asSpectator: false, syncJoin: null, syncHold: null }])
        expect(done.ini).toEqual(['User.ini [DefaultPlayer] OverrideClass='])
        expect(done.closed).toBe(1)
        expect(state.holds).toBe(0)
    })

    test('with the game open, switches the running game to the picked server', async ({ page }) => {
        const { dialog } = await openWindow(page, { game: 'open', random: 0 })
        await dialog.locator('[data-region="poland"]').click()
        await dialog.getByRole('button', { name: 'Join', exact: true }).click()
        await expect(dialog).toHaveCount(0)
        const done = await calls(page)
        expect(done.launches).toEqual([{ kind: 'switch', ip: '192.0.2.6', port: 7706, asSpectator: false, syncJoin: null, syncHold: null }])
        expect(done.ini).toEqual([])
    })

    test('the Casual switch shows above the regions, Certified first, and lists the casual servers', async ({ page }) => {
        const { dialog } = await openWindow(page)
        const kinds = dialog.getByRole('radiogroup', { name: 'Server type' })
        await expect(kinds.getByRole('radio')).toHaveText(['Certified', 'Casual'])
        await expect(kinds.getByRole('radio', { name: 'Certified' })).toHaveAttribute('aria-checked', 'true')
        await kinds.getByRole('radio', { name: 'Casual' }).click()
        await expect(kinds.getByRole('radio', { name: 'Casual' })).toHaveAttribute('aria-checked', 'true')
        expect(await rowsOf(dialog, 'data-region')).toEqual(['germany* Germany 1 free'])
        await dialog.getByRole('button', { name: 'Join', exact: true }).click()
        await expect(dialog).toHaveCount(0)
        expect((await calls(page)).launches.map(launch => launch.ip)).toEqual(['192.0.2.5'])
    })

    test('through a specific server: only the selected region, favourites first with their star, tournament and password marks, and a password server joins like its row did', async ({ page }) => {
        const { dialog } = await openWindow(page, { favorites: ['de-locked'] })
        await dialog.getByRole('button', { name: 'Choose a specific server' }).click()
        await expect(dialog.locator('[data-region-server]')).toHaveCount(5)
        expect(await rowsOf(dialog, 'data-region-server')).toEqual([
            'de-locked* DE 4 Map4',
            'de-1 DE 1 Map1',
            'de-2 DE 2 Map2',
            'de-duel DE 3 DUEL Map3',
            'de-casual DE 5 CASUAL Map5',
        ])
        const locked = dialog.locator('[data-region-server="de-locked"]')
        await expect(locked.getByRole('img', { name: 'Favorite' })).toBeVisible()
        await expect(locked.getByRole('img', { name: 'Password required' })).toBeVisible()
        await expect(dialog.getByRole('img', { name: 'Favorite' })).toHaveCount(1)
        await expect(dialog.locator('[data-region-server="pl-1"]')).toHaveCount(0)

        await dialog.getByRole('button', { name: 'Choose a region instead' }).click()
        await dialog.locator('[data-region="poland"]').click()
        await dialog.getByRole('button', { name: 'Choose a specific server' }).click()
        expect(await rowsOf(dialog, 'data-region-server')).toEqual(['pl-1* PL 6 Map6'])
        await dialog.getByRole('button', { name: 'Choose a region instead' }).click()
        await dialog.locator('[data-region="germany"]').click()
        await dialog.getByRole('button', { name: 'Choose a specific server' }).click()

        await locked.click()
        await dialog.getByRole('button', { name: 'Join', exact: true }).click()
        await expect(dialog).toHaveCount(0)
        expect((await calls(page)).launches).toEqual([
            { kind: 'launch', ip: '192.0.2.4', port: 7704, asSpectator: false, syncJoin: null, syncHold: null },
        ])
    })

    test('signed in, the Sync Privacy row saves a new choice at once', async ({ page }) => {
        const { dialog, state } = await openWindow(page, { token: 'join-token' })
        const row = dialog.locator('[data-join-empty-privacy]')
        await expect(row).toContainText('Choose who can join you on this server.')
        const choices = row.getByRole('radiogroup', { name: 'Sync Privacy' }).getByRole('radio')
        await expect(choices).toHaveText(['Open', 'Ask', 'Friends only', 'Off'])
        await expect(row.getByRole('radio', { name: 'Ask' })).toHaveAttribute('aria-checked', 'true')
        await row.getByRole('radio', { name: 'Open' }).click()
        await expect(row.getByRole('radio', { name: 'Open' })).toHaveAttribute('aria-checked', 'true')
        expect(state.saved).toEqual([{ mode: 1 }])
        await expect(row.getByRole('alert')).toHaveCount(0)
        await expect(dialog.locator('[data-region]')).toHaveCount(2)
    })

    test('signed in, a failed save shows an error and keeps your choice', async ({ page }) => {
        const { dialog, state } = await openWindow(page, { token: 'join-token', saveFails: true })
        const row = dialog.locator('[data-join-empty-privacy]')
        await row.getByRole('radio', { name: 'Off' }).click()
        await expect(row.getByRole('alert')).toBeVisible()
        await expect(row.getByRole('radio', { name: 'Ask' })).toHaveAttribute('aria-checked', 'true')
        expect(state.saved).toEqual([{ mode: 4 }])
        await dialog.getByRole('button', { name: 'Join', exact: true }).click()
        await expect(dialog).toHaveCount(0)
    })

    test('at 1280×720 the window fits with its specific servers and Sync Privacy row', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 720 })
        const { dialog } = await openWindow(page, { token: 'join-token', favorites: ['de-locked'] })
        await dialog.getByRole('button', { name: 'Choose a specific server' }).click()
        await expect(dialog.locator('[data-join-empty-privacy]')).toBeVisible()
        const panel = dialog.locator('.modal-panel')
        const box = (await panel.boundingBox())!
        expect(box.y).toBeGreaterThanOrEqual(0)
        expect(box.y + box.height).toBeLessThanOrEqual(720)
        expect(box.x + box.width).toBeLessThanOrEqual(1280)
        const join = dialog.getByRole('button', { name: 'Join', exact: true })
        await expect(join).toBeInViewport()
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
    })
})
