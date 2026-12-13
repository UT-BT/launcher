import path from 'path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { horizontalOverflow } from './layout'
import { mockApi, railWidth, SIDEBAR_COLLAPSED_KEY } from './sidebarRail'

const VIEWER = { id: '900000000000000000', alias: 'TestViewer' }
const FRIEND_ID = '900000000000000011'

const person = (id: string, name: string, isSpectator = false) => ({
    id, name, alias: name, ping: 60, time: 300, team: 0, deaths: 0, is_spectator: isSpectator, active_title: null,
})

const row = (id: string, number: number, region: string, extra: Record<string, unknown>) => ({
    id, ip: '192.0.2.10', hostport: 7777, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${number} (${region})`,
    map_name: 'CTF-BT-Solo', max_players: 1, player_count: 0, spectators: 0, players: [], ruleset: 'certified', region,
    tournament: false, password_protected: false, sync_group: null, ...extra,
})

const GROUP = { id: 7, map_name: 'CTF-BT-Together', member_count: 3 }

const SERVERS = [
    row('busy', 1, 'Poland', { map_name: 'CTF-BT-Lonely', player_count: 1, players: [person('31', 'SoloRunner')] }),
    row('alpha', 2, 'Germany', {
        map_name: 'CTF-BT-Together', player_count: 1, spectators: 1, sync_group: GROUP,
        players: [person(FRIEND_ID, 'AmberFox'), person('13', 'Watcher', true)],
    }),
    row('bravo', 3, 'Germany', { map_name: 'CTF-BT-Elsewhere', player_count: 1, sync_group: GROUP, players: [person('14', 'BasaltFox')] }),
    row('charlie', 4, 'Germany', { map_name: 'CTF-BT-Third', sync_group: GROUP }),
    row('free-de', 5, 'Germany', { map_name: 'CTF-BT-Quiet' }),
    row('free-uk', 6, 'United Kingdom', { map_name: 'CTF-BT-Harbor' }),
    {
        ...row('casual', 1, 'Germany', {
            map_name: 'CTF-BT-Crowd', ruleset: 'casual', max_players: 12, player_count: 3,
            players: [person('41', 'Ann'), person('42', 'Bob'), person('43', 'Cid')],
        }),
        hostname: '[UTBT.NET] - BunnyTrack Casual Server #1 (Germany)',
    },
]

async function openServers(page: Page, { signedIn = false, collapsed = false, servers = SERVERS }: { signedIn?: boolean; collapsed?: boolean; servers?: unknown[] } = {}) {
    await page.addInitScript(({ signedIn, collapsed, viewer, key }) => {
        localStorage.setItem('utbt:serversPageTutorial:v1', JSON.stringify({ seen: true, version: 1 }))
        localStorage.setItem(key, JSON.stringify(collapsed))
        if (!signedIn) return
        localStorage.setItem('utbt:webAuth:v1', JSON.stringify({
            discordId: viewer.id, username: 'testviewer', avatar: '', accessToken: 'servers-token',
            refreshToken: 'servers-refresh', expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        }))
    }, { signedIn, collapsed, viewer: VIEWER, key: SIDEBAR_COLLAPSED_KEY })
    await mockApi(page)
    await page.route(/https:\/\/(api|gateway)\.utbt\.net\/.*/, async route => {
        const url = new URL(route.request().url())
        const path = url.pathname.replace(/\/$/, '')
        if (url.hostname === 'gateway.utbt.net') {
            await route.fulfill({ json: path === '/server-info' ? servers : [] })
            return
        }
        if (path === '/sync/me') {
            await route.fulfill({
                json: {
                    mode: 2, max_list: 100, blocked: [], requests: { received: [], sent: [] },
                    friends: [{ id: FRIEND_ID, name: 'AmberFox', playing: { server_id: 'alpha', map_name: 'CTF-BT-Together', spectator: false } }],
                },
                headers: { 'Cache-Control': 'no-store' },
            })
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
        await route.fallback()
    })
    await page.goto('/servers')
    await expect(page.getByRole('heading', { name: 'Servers', level: 1 })).toBeVisible()
}

function table(page: Page): Locator {
    return page.getByRole('main').getByRole('table')
}

async function tableOrder(page: Page): Promise<string[]> {
    await expect(table(page).locator('tr[data-server-row="free-uk"]')).toBeVisible()
    return table(page).locator('tbody > tr').evaluateAll(rows => rows.map(tr => {
        const section = tr.querySelector('[data-server-section]')
        if (section) return `# ${section.textContent}`
        const group = tr.getAttribute('data-sync-group')
        if (group) return `group ${group}`
        const id = tr.getAttribute('data-server-row') ?? ''
        return tr.hasAttribute('data-sync-member') ? `  ${id}` : id
    }))
}

function serverRow(page: Page, id: string): Locator {
    return table(page).locator(`tr[data-server-row="${id}"]`)
}

test.describe('desktop', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop layout only')

    test('Playing now lists the synced group first, then occupied servers; Free follows with its count', async ({ page }) => {
        await openServers(page)
        expect(await tableOrder(page)).toEqual([
            '# Playing now', 'group 7', '  alpha', '  bravo', '  charlie', 'casual', 'busy',
            '# Free · 2', 'free-de', 'free-uk',
        ])
        await expect(page.getByRole('heading', { name: 'Playing now', level: 2 })).toBeVisible()
        await expect(page.getByRole('heading', { name: 'Free · 2', level: 2 })).toBeVisible()
        await expect(page.getByText('Currently 6 players on 7 servers')).toBeVisible()
    })

    test('a synced group is one block: a header with no map and its counts, then member rows each with their own map', async ({ page }) => {
        await openServers(page)
        const header = table(page).locator('tr[data-sync-group="7"]')
        await expect(header).toHaveText(/Synced group\s*3 servers\s*2 playing\s*1 free/)
        await expect(header.locator('img')).toHaveCount(0)
        await expect(header).not.toContainText('Together')
        await expect(serverRow(page, 'alpha')).toContainText('Together')
        await expect(serverRow(page, 'bravo')).toContainText('Elsewhere')
        await expect(serverRow(page, 'charlie')).toContainText('Third')
        await expect(page.getByRole('button', { name: /Group details/ })).toHaveCount(0)
        await expect(page.getByText('Linked servers')).toHaveCount(0)
    })

    test('a row shows the map, the server by region and number, the player or Free, and who is watching', async ({ page }) => {
        await openServers(page)
        const alpha = serverRow(page, 'alpha')
        await expect(alpha.getByText('DE 2', { exact: true })).toBeVisible()
        await expect(alpha.getByText('AmberFox', { exact: true })).toBeVisible()
        await expect(alpha.getByRole('img', { name: '1 watching' })).toBeVisible()
        await expect(alpha.getByText('Watcher')).toHaveCount(0)
        await expect(serverRow(page, 'free-uk').getByText('UK 6', { exact: true })).toBeVisible()
        await expect(serverRow(page, 'free-uk').getByText('Free', { exact: true })).toBeVisible()
        await expect(serverRow(page, 'free-uk').getByRole('button', { name: 'Favorite UK 6' })).toBeVisible()
        await expect(table(page).getByRole('button', { name: /^(Play|Watch|Join|Spec)$/ })).toHaveCount(0)
        await expect(table(page).locator('[data-server-type]')).toHaveCount(1)
    })

    test('a server that is not one-slot certified shows its type, the first name then +N, and its slots', async ({ page }) => {
        await openServers(page)
        const casual = serverRow(page, 'casual')
        await expect(casual.locator('[data-server-type]')).toHaveText('Casual')
        await expect(casual.locator('[data-server-player]')).toHaveText(/Ann\s*\+2\s*3\/12/)
    })

    test('region chips, the Synced toggle and one search narrow the list; the type filter is gone', async ({ page }) => {
        await openServers(page)
        const regions = page.getByRole('group', { name: 'Region' })
        await expect(regions.getByRole('button')).toHaveText(['All', 'DE', 'PL', 'UK'])
        await expect(page.getByRole('button', { name: 'Friends playing' })).toHaveCount(0)
        await expect(page.getByRole('button', { name: /^Filters/ })).toHaveCount(0)
        await expect(page.getByText('Duel', { exact: true })).toHaveCount(0)

        await regions.getByRole('button', { name: 'UK' }).click()
        await expect(regions.getByRole('button', { name: 'UK' })).toHaveAttribute('aria-pressed', 'true')
        await expect(table(page).locator('tr[data-server-row]')).toHaveCount(1)
        await regions.getByRole('button', { name: 'All' }).click()

        await page.getByRole('button', { name: 'Synced' }).click()
        await expect(table(page).locator('tr[data-server-row]')).toHaveCount(3)
        await expect(table(page).locator('tr[data-sync-group]')).toHaveCount(1)
        await page.getByRole('button', { name: 'Synced' }).click()

        const search = page.getByRole('searchbox', { name: 'Search maps, servers and players' })
        await search.fill('basalt')
        expect(await table(page).locator('tbody > tr').evaluateAll(rows => rows.map(tr => tr.getAttribute('data-server-row') ?? tr.getAttribute('data-sync-group') ?? 'section')))
            .toEqual(['section', '7', 'bravo'])
        await search.fill('harbor')
        await expect(table(page).locator('tr[data-server-row]')).toHaveCount(1)
        await expect(serverRow(page, 'free-uk')).toBeVisible()
        await search.fill('nothing like this')
        await expect(page.getByText('No servers match your filters.')).toBeVisible()
        await page.getByRole('button', { name: 'Clear search' }).click()
        await expect(table(page).locator('tr[data-server-row]')).toHaveCount(7)
    })

    test('signed in, a friend gets the friend icon before their name, and Friends playing keeps their servers', async ({ page }) => {
        await openServers(page, { signedIn: true })
        const icon = serverRow(page, 'alpha').getByRole('img', { name: 'Friend', exact: true })
        await expect(icon).toBeVisible()
        await expect(table(page).getByRole('img', { name: 'Friend', exact: true })).toHaveCount(1)
        const iconBox = (await icon.boundingBox())!
        const nameBox = (await serverRow(page, 'alpha').getByText('AmberFox', { exact: true }).boundingBox())!
        expect(iconBox.x + iconBox.width).toBeLessThanOrEqual(nameBox.x)
        await icon.hover()
        await expect(page.getByText('Friend', { exact: true })).toBeVisible()
        await expect(table(page).locator('tr[data-sync-group="7"]')).toContainText('1 friend')

        await page.getByRole('button', { name: 'Friends playing' }).click()
        await expect(table(page).locator('tr[data-server-row]')).toHaveCount(1)
        await expect(serverRow(page, 'alpha')).toBeVisible()
    })

    test('signed out there is no friend icon and no friends count', async ({ page }) => {
        await openServers(page)
        await expect(serverRow(page, 'alpha')).toBeVisible()
        await expect(table(page).getByRole('img', { name: 'Friend', exact: true })).toHaveCount(0)
        await expect(table(page).locator('tr[data-sync-group="7"]')).not.toContainText('friend')
    })

    for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
        test(`at ${viewport.width}×${viewport.height} with the sidebar expanded every column shows without sideways scroll`, async ({ page }) => {
            await page.setViewportSize(viewport)
            await openServers(page)
            expect(await railWidth(page)).toBeGreaterThan(200)
            await expect(serverRow(page, 'free-uk')).toBeVisible()
            const headers = await table(page).locator('thead th').allTextContents()
            expect(headers.map(header => header.trim())).toEqual(['', 'Map', 'Server', 'Player', 'Watching', ''])
            const shell = table(page).locator('xpath=..')
            const fits = await shell.evaluate(element => element.scrollWidth <= element.clientWidth)
            expect(fits).toBe(true)
            const shellBox = (await shell.boundingBox())!
            for (const cell of await serverRow(page, 'alpha').locator('td').all()) {
                const box = (await cell.boundingBox())!
                expect(box.x + box.width).toBeLessThanOrEqual(shellBox.x + shellBox.width + 1)
            }
            const height = (await serverRow(page, 'free-uk').boundingBox())!.height
            expect(height).toBeGreaterThanOrEqual(44)
            expect(height).toBeLessThanOrEqual(52)
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
        })
    }
})

test('on a 360 px phone rows stack in the same sections with chips, no Play or Watch, and nothing scrolls sideways', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await openServers(page)
    const list = page.getByRole('list', { name: 'Servers' })
    await expect(list).toBeVisible()
    const cards = list.locator(':scope > [role="listitem"]')
    await expect(cards).toHaveCount(10)
    await expect(cards.nth(0)).toHaveText('Playing now')
    await expect(cards.nth(1)).toContainText('Synced group')
    await expect(cards.nth(7)).toHaveText('Free · 2')
    const free = cards.filter({ has: page.locator('[data-server-row="free-uk"]') })
    await expect(free).toContainText('Harbor')
    await expect(free).toContainText('Free')
    await expect(free).toContainText('UK 6')
    await expect(list.getByRole('button', { name: /^(Play|Watch)$/ })).toHaveCount(0)
    await expect(page.getByRole('group', { name: 'Region' }).getByRole('button', { name: 'UK' })).toBeAttached()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
})

const HARNESS = `/@fs/${path.resolve(__dirname, 'serverRowsHarness.html').replace(/\\/g, '/').replace(/^\/+/, '')}`

const MANY_SERVERS = [
    ...SERVERS,
    ...Array.from({ length: 24 }, (_, i) => row(`extra-${i}`, 20 + i, 'Germany', { map_name: `CTF-BT-Extra${i}` })),
]

interface Box { x: number; y: number; width: number; height: number }

const overlaps = (a: Box, b: Box) =>
    a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5

async function harnessProblems(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        const problems: string[] = []
        const box = (el: Element) => el.getBoundingClientRect()
        const hit = (a: DOMRect, b: DOMRect) =>
            a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
        const inside = (inner: DOMRect, outer: DOMRect) =>
            inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5
        const shell = document.querySelector('table')!.parentElement!
        if (shell.scrollWidth > shell.clientWidth) problems.push(`the table scrolls sideways by ${shell.scrollWidth - shell.clientWidth} px`)
        for (const tr of document.querySelectorAll('tr[data-server-row]')) {
            const id = tr.getAttribute('data-server-row')
            for (const td of tr.querySelectorAll(':scope > td')) {
                for (const child of td.querySelectorAll(':scope > *, [data-server-actions] > *, [data-server-player] > *')) {
                    if (!inside(box(child), box(td))) problems.push(`${id}: ${child.textContent || child.tagName} leaves its cell`)
                }
            }
            const actions = [...tr.querySelectorAll('[data-server-actions] button')]
            actions.forEach((a, i) => actions.slice(i + 1).forEach(b => {
                if (hit(box(a), box(b))) problems.push(`${id}: ${a.textContent || a.getAttribute('aria-label')} overlaps ${b.textContent || b.getAttribute('aria-label')}`)
            }))
        }
        for (const tr of document.querySelectorAll('tr[data-sync-group]')) {
            const items = [...tr.querySelectorAll('[data-group-counts] li')]
            if (new Set(items.map(li => Math.round(box(li).top))).size !== 1) problems.push('the group counts wrap')
            const button = tr.querySelector('[data-group-actions] button')
            for (const list of tr.querySelectorAll('[data-group-counts]')) {
                if (button && hit(box(list), box(button))) problems.push('the group counts run into Play together')
            }
        }
        return problems
    })
}

test.describe('the page fits', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop layout only')

    for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
        for (const collapsed of [false, true]) {
            const sidebar = collapsed ? 'collapsed' : 'expanded'
            test(`at ${viewport.width}×${viewport.height} with the sidebar ${sidebar}: no row buttons overlap, group counts stay on one line, and the pill clears the last row`, async ({ page }) => {
                await page.setViewportSize(viewport)
                await openServers(page, { signedIn: true, collapsed, servers: MANY_SERVERS })
                if (collapsed) expect(await railWidth(page)).toBeLessThan(200)
                else expect(await railWidth(page)).toBeGreaterThan(200)
                const last = serverRow(page, 'extra-23')
                await expect(last).toBeVisible()
                const pill = page.locator('[data-friends-pill]')
                await expect(pill).toBeVisible()

                const counts = table(page).locator('tr[data-sync-group="7"] [data-group-counts] li')
                await expect(counts).toHaveCount(4)
                const tops = new Set((await counts.evaluateAll(items => items.map(li => Math.round(li.getBoundingClientRect().top)))))
                expect(tops.size).toBe(1)

                await page.getByRole('main').evaluate(main => { main.scrollTop = main.scrollHeight })
                await expect.poll(async () => overlaps((await pill.boundingBox())!, (await last.boundingBox())!)).toBe(false)
                const pillBox = (await pill.boundingBox())!
                const lastBox = (await last.boundingBox())!
                expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(pillBox.y)

                const shellWidth = (await table(page).locator('xpath=..').boundingBox())!.width
                await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort())
                await page.goto(`${HARNESS}?width=${Math.round(shellWidth)}`)
                await expect(page.locator('thead th')).toHaveCount(7)
                await expect(page.locator('tr[data-server-row="s44"] [data-server-actions] button')).toHaveCount(4)
                await expect(page.locator('tr[data-server-row="s43"]')).toContainText('Not joinable')
                await expect(page.locator('tr[data-server-row="s42"]')).toContainText('Ask to play')
                expect(await harnessProblems(page)).toEqual([])
            })
        }
    }
})

