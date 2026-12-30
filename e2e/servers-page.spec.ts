import path from 'path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { horizontalOverflow } from './layout'
import { mockApi, railWidth, SIDEBAR_COLLAPSED_KEY } from './sidebarRail'

const VIEWER = { id: '900000000000000000', alias: 'TestViewer' }
const FRIEND_ID = '900000000000000011'
const BOT_ID = '1348765109580861534'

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
    row('bravo', 3, 'Germany', {
        map_name: 'CTF-BT-Elsewhere', player_count: 1, spectators: 2, sync_group: GROUP,
        players: [person('14', 'BasaltFox'), person(BOT_ID, 'utbt_spectator', true), person('15', 'Onlooker', true)],
    }),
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

function tables(page: Page): Locator {
    return page.getByRole('main').locator('table')
}

function playing(page: Page): Locator {
    return page.getByRole('main').locator('section[data-server-table="playing"]')
}

async function rowIds(page: Page): Promise<string[]> {
    return playing(page).locator('tbody > tr').evaluateAll(rows => rows.map(tr => {
        const group = tr.getAttribute('data-sync-group')
        if (group) return `group ${group}`
        const row = tr.getAttribute('data-server-row')
        if (!row) return `empty: ${tr.textContent?.trim()}`
        return tr.hasAttribute('data-sync-member') ? `  ${row}` : row
    }))
}

function serverRow(page: Page, id: string): Locator {
    return tables(page).locator(`tr[data-server-row="${id}"]`)
}

test.describe('desktop', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop layout only')

    test('Playing now is the one table, under a heading with its counts, with no Free table and no divider rows', async ({ page }) => {
        await openServers(page)
        await expect(serverRow(page, 'busy')).toBeVisible()
        await expect(tables(page)).toHaveCount(1)
        await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText(['Playing now · 6 players on 5 servers'])
        expect(await rowIds(page)).toEqual(['group 7', '  alpha', '  bravo', '  charlie', 'casual', 'busy'])
        await expect(page.getByRole('main').locator('section[data-server-table="free"]')).toHaveCount(0)
        await expect(serverRow(page, 'free-de')).toHaveCount(0)
        await expect(serverRow(page, 'free-uk')).toHaveCount(0)
        await expect(playing(page).locator('thead th')).toHaveCount(6)
        await expect(playing(page).locator('[data-server-section]')).toHaveCount(1)
        await expect(playing(page).locator('tbody [data-server-section]')).toHaveCount(0)
        await expect(page.getByText('Currently 6 players on 7 servers')).toBeVisible()
    })

    test('on the web, a plain line between the filter chips and Playing now counts the free servers, and there is no Join empty server button', async ({ page }) => {
        await openServers(page)
        await expect(page.locator('[data-free-now]')).toHaveText('2 servers free right now')
        const line = (await page.locator('[data-free-now]').boundingBox())!
        const chips = (await page.locator('[data-server-filters]').boundingBox())!
        const table = (await playing(page).boundingBox())!
        expect(line.y).toBeGreaterThanOrEqual(chips.y + chips.height)
        expect(line.y + line.height).toBeLessThanOrEqual(table.y)
        await expect(page.getByRole('button', { name: 'Join empty server' })).toHaveCount(0)
        await expect(page.locator('[data-join-empty]')).toHaveCount(0)
        await page.getByRole('group', { name: 'Region' }).getByRole('button', { name: 'UK' }).click()
        await expect(page.locator('[data-free-now]')).toHaveText('2 servers free right now')
    })

    test('a synced group is one block: a header reading N playing with no map, free count or dots, then member rows each with their own map', async ({ page }) => {
        await openServers(page)
        const header = tables(page).locator('tr[data-sync-group="7"]')
        await expect(header).toHaveText(/^\s*Synced group\s*3 servers\s*2 playing\s*$/)
        await expect(header).not.toContainText('free')
        await expect(header).not.toContainText('·')
        await expect(header.locator('img')).toHaveCount(0)
        await expect(header).not.toContainText('Together')
        await expect(serverRow(page, 'alpha')).toContainText('Together')
        await expect(serverRow(page, 'bravo')).toContainText('Elsewhere')
        await expect(serverRow(page, 'charlie')).toContainText('Third')
        await expect(page.getByRole('button', { name: /Group details/ })).toHaveCount(0)
        await expect(page.getByText('Linked servers')).toHaveCount(0)
    })

    test('a row shows the map, the region flag named in full, the player or Free, and who is watching', async ({ page }) => {
        await openServers(page)
        const alpha = serverRow(page, 'alpha')
        const flag = alpha.getByRole('img', { name: 'Germany · Certified Server #2', exact: true })
        await expect(flag).toBeVisible()
        await expect(flag.locator('img')).toHaveAttribute('src', 'https://flagcdn.com/w40/de.png')
        await expect(alpha.getByText('DE 2', { exact: true })).toHaveCount(0)
        await flag.hover()
        await expect(page.getByText('Germany · Certified Server #2', { exact: true })).toBeVisible()
        await expect(alpha.getByText('AmberFox', { exact: true })).toBeVisible()
        await expect(alpha.getByRole('button', { name: '1 watching' })).toBeVisible()
        await expect(alpha.getByText('Watcher')).toHaveCount(0)
        const pl = serverRow(page, 'busy')
        await expect(pl.getByRole('img', { name: 'Poland · Certified Server #1', exact: true })).toBeVisible()
        await expect(pl.getByRole('button', { name: 'Favorite PL 1' })).toBeVisible()
        await expect(pl.locator('[data-watching], [role="img"][aria-label$="watching"]')).toHaveCount(0)
        await expect(serverRow(page, 'charlie').getByText('Free', { exact: true })).toBeVisible()
        await expect(tables(page).getByRole('button', { name: /^(Play|Watch|Join|Spec)$/ })).toHaveCount(0)
        await expect(tables(page).locator('[data-server-type]')).toHaveCount(1)
    })

    test('a server with no known region shows its short name instead of a flag', async ({ page }) => {
        await openServers(page, { servers: [...SERVERS, row('far', 8, 'Atlantis', { map_name: 'CTF-BT-Deep', player_count: 1, players: [person('32', 'DeepRunner')] })] })
        const far = serverRow(page, 'far')
        await expect(far.getByText('ATL 8', { exact: true })).toBeVisible()
        await expect(far.locator('[data-server-flag]')).toHaveCount(0)
        await expect(far.locator('img[src*="flagcdn"]')).toHaveCount(0)
    })

    test('hovering or clicking the watching count lists the spectators by name, the bot linking to its stream', async ({ page }) => {
        await openServers(page)
        const alphaWatch = serverRow(page, 'alpha').getByRole('button', { name: '1 watching' })
        await alphaWatch.hover()
        const menu = page.getByRole('menu')
        await expect(menu).toBeVisible()
        await expect(menu).toContainText('1 spectator')
        await expect(menu.getByText('Watcher', { exact: true })).toBeVisible()
        await expect(menu).not.toContainText('AmberFox')
        await page.getByRole('heading', { name: 'Servers', level: 1 }).hover()
        await expect(menu).toHaveCount(0)

        const bravoWatch = serverRow(page, 'bravo').getByRole('button', { name: '2 watching' })
        await bravoWatch.click()
        await expect(menu).toBeVisible()
        await page.getByRole('heading', { name: 'Servers', level: 1 }).hover()
        await expect(menu).toBeVisible()
        await expect(menu).toContainText('2 spectators')
        await expect(menu.getByText('Onlooker', { exact: true })).toBeVisible()
        await expect(menu).not.toContainText('BasaltFox')
        const bot = menu.getByRole('menuitem', { name: 'UTBT Spectator Bot' })
        await expect(bot).toBeVisible()
        await page.context().route(/twitch\.tv/, route => route.fulfill({ body: '' }))
        const popup = page.waitForEvent('popup')
        await bot.click()
        await (await popup).waitForURL(/twitch\.tv\/utbt_spectator/)
        await expect(menu).toHaveCount(0)

        await bravoWatch.click()
        await expect(menu).toBeVisible()
        await bravoWatch.click()
        await expect(menu).toHaveCount(0)
        await bravoWatch.click()
        await page.keyboard.press('Escape')
        await expect(menu).toHaveCount(0)

        await expect(serverRow(page, 'busy').locator('[data-watching]')).toHaveCount(0)
    })

    test('a server with a short name and the casual type shows its type, the first name then +N, and its slots', async ({ page }) => {
        await openServers(page)
        const casual = serverRow(page, 'casual')
        await expect(casual.locator('[data-server-type]')).toHaveText('Casual')
        await expect(casual.getByRole('img', { name: 'Germany · Casual Server #1', exact: true })).toBeVisible()
        await expect(casual.locator('[data-server-player]')).toHaveText(/Ann\s*\+2\s*3\/12/)
    })

    test('region chips, the Synced toggle and one search narrow the table; an empty one says so', async ({ page }) => {
        await openServers(page)
        const regions = page.getByRole('group', { name: 'Region' })
        await expect(regions.getByRole('button')).toHaveText(['All', 'DE', 'PL', 'UK'])
        await expect(page.getByRole('button', { name: 'Friends playing' })).toHaveCount(0)
        await expect(page.getByRole('button', { name: /^Filters/ })).toHaveCount(0)
        await expect(page.getByText('Duel', { exact: true })).toHaveCount(0)

        await regions.getByRole('button', { name: 'UK' }).click()
        await expect(regions.getByRole('button', { name: 'UK' })).toHaveAttribute('aria-pressed', 'true')
        await expect(tables(page).locator('tr[data-server-row]')).toHaveCount(0)
        await expect(playing(page)).toContainText('No servers with players match your filters.')
        await expect(playing(page).getByRole('heading', { level: 2 })).toHaveText('Playing now')
        await regions.getByRole('button', { name: 'PL' }).click()
        await expect(tables(page).locator('tr[data-server-row]')).toHaveCount(1)
        await regions.getByRole('button', { name: 'All' }).click()

        await page.getByRole('button', { name: 'Synced' }).click()
        await expect(tables(page).locator('tr[data-server-row]')).toHaveCount(3)
        await expect(tables(page).locator('tr[data-sync-group]')).toHaveCount(1)
        await page.getByRole('button', { name: 'Synced' }).click()

        const search = page.getByRole('searchbox', { name: 'Search maps, servers and players' })
        await search.fill('basalt')
        expect(await rowIds(page)).toEqual(['group 7', '  bravo'])
        await search.fill('lonely')
        await expect(tables(page).locator('tr[data-server-row]')).toHaveCount(1)
        await expect(serverRow(page, 'busy')).toBeVisible()
        await search.fill('harbor')
        expect(await rowIds(page)).toEqual(['empty: No servers with players match your filters.'])
        await search.fill('nothing like this')
        await expect(tables(page)).toHaveCount(1)
        await expect(playing(page)).toContainText('No servers with players match your filters.')
        await page.getByRole('button', { name: 'Clear search' }).click()
        await expect(tables(page).locator('tr[data-server-row]')).toHaveCount(5)
    })

    test('with nobody playing, the table says so and the count line says how many are free', async ({ page }) => {
        await openServers(page, { servers: [] })
        await expect(playing(page)).toContainText('Nobody is playing right now.')
        await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText(['Playing now'])
        await expect(page.locator('[data-free-now]')).toHaveText('No servers free right now')
        await expect(playing(page).getByRole('button', { name: 'Join empty server' })).toHaveCount(0)
    })

    test('signed in, a friend gets the Friend icon after their name, never in front of them, the group counts its friends, and Friends playing keeps their servers', async ({ page }) => {
        await openServers(page, { signedIn: true })
        const icon = serverRow(page, 'alpha').locator('[data-friend-icon]')
        await expect(icon).toHaveAttribute('aria-label', 'Friend')
        await expect(icon).toBeVisible()
        await expect(tables(page).locator('[data-friend-icon]')).toHaveCount(1)
        const iconBox = (await icon.boundingBox())!
        const nameBox = (await serverRow(page, 'alpha').getByText('AmberFox', { exact: true }).boundingBox())!
        expect(iconBox.x).toBeGreaterThanOrEqual(nameBox.x + nameBox.width)
        expect(Math.abs((iconBox.y + iconBox.height / 2) - (nameBox.y + nameBox.height / 2))).toBeLessThanOrEqual(2)
        await expect(tables(page).getByRole('img', { name: 'Friend' })).toHaveCount(1)
        await expect(serverRow(page, 'alpha').locator('[data-server-player] > :first-child')).toContainText('AmberFox')
        await expect(tables(page).locator('tr[data-sync-group="7"] [data-group-counts]')).toHaveText(['3 servers', '2 playing (1 friend)'])

        await page.getByRole('button', { name: 'Friends playing' }).click()
        await expect(tables(page).locator('tr[data-server-row]')).toHaveCount(1)
        await expect(serverRow(page, 'alpha')).toBeVisible()
    })

    test('signed out there is no Friend icon and no friends count', async ({ page }) => {
        await openServers(page)
        await expect(serverRow(page, 'alpha')).toBeVisible()
        await expect(tables(page).locator('[data-friend-icon]')).toHaveCount(0)
        await expect(tables(page).locator('tr[data-sync-group="7"]')).not.toContainText('friend')
    })

    for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
        test(`at ${viewport.width}×${viewport.height} a friend with a long name and a title keeps the whole Friend icon in the player cell while the name truncates`, async ({ page }) => {
            await page.setViewportSize(viewport)
            const longName = 'AmberFoxWithAVeryLongPlayerNameIndeed'
            const servers = SERVERS.map(server => server.id !== 'alpha' ? server : {
                ...server,
                players: [
                    { ...person(FRIEND_ID, longName), active_title: { name: 'Legendary Speed Demon', rarity: 4, color_r: 220, color_g: 160, color_b: 40 } },
                    person('13', 'Watcher', true),
                ],
            })
            await openServers(page, { signedIn: true, servers })
            expect(await railWidth(page)).toBeGreaterThan(200)
            const cell = serverRow(page, 'alpha').locator('td').filter({ has: page.locator('[data-server-player]') })
            const icon = cell.locator('[data-friend-icon]')
            await expect(icon).toHaveAttribute('aria-label', 'Friend')
            await expect(cell).toContainText('Legendary Speed Demon')
            const fit = await cell.evaluate(td => {
                const box = (el: Element) => el.getBoundingClientRect()
                const iconEl = td.querySelector('[data-friend-icon]') as HTMLElement
                const name = [...td.querySelectorAll('span')].find(span => span.childElementCount === 0 && span.textContent?.startsWith('AmberFox'))!
                const cellBox = box(td)
                return {
                    iconInside: box(iconEl).left >= cellBox.left - 0.5 && box(iconEl).right <= cellBox.right + 0.5,
                    iconWhole: iconEl.scrollWidth <= iconEl.clientWidth,
                    iconAfterName: box(iconEl).left >= box(name).right,
                    nameTruncated: name.scrollWidth > name.clientWidth,
                }
            })
            expect(fit.iconInside).toBe(true)
            expect(fit.iconWhole).toBe(true)
            expect(fit.iconAfterName).toBe(true)
            if (viewport.width === 1280) expect(fit.nameTruncated).toBe(true)
            const height = (await serverRow(page, 'alpha').boundingBox())!.height
            expect(height).toBeGreaterThanOrEqual(44)
            expect(height).toBeLessThanOrEqual(52)
            const shell = playing(page).locator('table').locator('xpath=..')
            expect(await shell.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
        })
    }

    for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
        test(`at ${viewport.width}×${viewport.height} with the sidebar expanded every column shows in the table without sideways scroll`, async ({ page }) => {
            await page.setViewportSize(viewport)
            await openServers(page)
            expect(await railWidth(page)).toBeGreaterThan(200)
            await expect(serverRow(page, 'busy')).toBeVisible()
            const table = playing(page).locator('table')
            const headers = await table.locator('thead th').allTextContents()
            expect(headers.map(header => header.trim())).toEqual(['', 'Map', 'Server', 'Player', 'Watching', ''])
            const shell = table.locator('xpath=..')
            expect(await shell.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
            const shellBox = (await shell.boundingBox())!
            for (const sample of ['alpha', 'busy']) {
                for (const cell of await serverRow(page, sample).locator('td').all()) {
                    const box = (await cell.boundingBox())!
                    expect(box.x + box.width).toBeLessThanOrEqual(shellBox.x + shellBox.width + 1)
                }
            }
            for (const id of ['alpha', 'busy']) {
                const height = (await serverRow(page, id).boundingBox())!.height
                expect(height).toBeGreaterThanOrEqual(44)
                expect(height).toBeLessThanOrEqual(52)
            }
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
        })
    }
})

test('on a 360 px phone Playing now stacks as cards under its heading, with flags, chips, the free count line, no Play, Watch or Join empty server, and nothing scrolls sideways', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await openServers(page)
    const main = page.getByRole('main')
    const cards = main.getByRole('list', { name: 'Playing now', exact: true })
    await expect(cards).toBeVisible()
    await expect(main.getByRole('list', { name: 'Free', exact: true })).toHaveCount(0)
    await expect(main.getByRole('heading', { level: 2 })).toHaveText(['Playing now · 6 players on 5 servers'])
    await expect(cards.locator(':scope > [role="listitem"]')).toHaveCount(6)
    await expect(cards.locator(':scope > [role="listitem"]').first()).toHaveText(/^Synced group\s*3 servers\s*2 playing$/)
    const pl = cards.locator(':scope > [role="listitem"]').filter({ has: page.locator('[data-server-row="busy"]') })
    await expect(pl).toContainText('Lonely')
    await expect(pl.getByRole('img', { name: 'Poland · Certified Server #1', exact: true })).toBeVisible()
    await expect(page.locator('[data-free-now]')).toHaveText('2 servers free right now')
    await expect(main.getByRole('button', { name: /^(Play|Watch|Join empty server)$/ })).toHaveCount(0)
    await expect(page.getByRole('group', { name: 'Region' }).getByRole('button', { name: 'UK' })).toBeAttached()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
})

test('the refresh time takes the same room whatever its digits, so a refresh never rewraps the header', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 780 })
    await page.clock.setFixedTime(new Date(2027, 0, 12, 11, 11, 11))
    await openServers(page)
    const label = page.getByRole('main').getByText(/^\s*\(Refreshed at/)
    await expect(label).toContainText('11:11:11')
    const narrowDigits = (await label.boundingBox())!

    await page.clock.setFixedTime(new Date(2027, 0, 12, 20, 40, 48))
    await page.reload()
    await expect(label).toContainText('20:40:48')
    const wideDigits = (await label.boundingBox())!

    expect(wideDigits.width).toBeCloseTo(narrowDigits.width, 1)
    expect(wideDigits.height).toBe(narrowDigits.height)
})

test('on a 360 px phone a friend\'s card keeps the whole Friend icon after a long name', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    const servers = SERVERS.map(server => server.id !== 'alpha' ? server : {
        ...server,
        players: [person(FRIEND_ID, 'AmberFoxWithAVeryLongPlayerNameIndeed'), person('13', 'Watcher', true)],
    })
    await openServers(page, { signedIn: true, servers })
    const card = page.getByRole('main').getByRole('list', { name: 'Playing now', exact: true }).locator('[data-server-row="alpha"]')
    const icon = card.locator('[data-friend-icon]')
    await expect(icon).toHaveAttribute('aria-label', 'Friend')
    const fit = await card.evaluate(face => {
        const iconEl = face.querySelector('[data-friend-icon]') as HTMLElement
        const iconBox = iconEl.getBoundingClientRect()
        const faceBox = face.getBoundingClientRect()
        return { inside: iconBox.left >= faceBox.left && iconBox.right <= faceBox.right + 0.5, whole: iconEl.scrollWidth <= iconEl.clientWidth }
    })
    expect(fit).toEqual({ inside: true, whole: true })
    await expect(page.getByRole('main').locator('[data-friend-icon]')).toHaveCount(1)
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
})

const HARNESS = `/@fs/${path.resolve(__dirname, 'serverRowsHarness.html').replace(/\\/g, '/').replace(/^\/+/, '')}`

const MANY_SERVERS = [
    ...SERVERS,
    ...Array.from({ length: 24 }, (_, i) => row(`extra-${i}`, 20 + i, 'United Kingdom', {
        map_name: `CTF-BT-Extra${i}`, player_count: 1, players: [person(String(500 + i), `Runner${i}`)],
    })),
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
        const oneLine = (items: Element[]) => items.every(a => items.every(b => box(a).top < box(b).bottom - 0.5 && box(b).top < box(a).bottom - 0.5))
        for (const table of document.querySelectorAll('table')) {
            const shell = table.parentElement!
            if (shell.scrollWidth > shell.clientWidth) problems.push(`a table scrolls sideways by ${shell.scrollWidth - shell.clientWidth} px`)
        }
        for (const tr of document.querySelectorAll('tr[data-server-row]')) {
            const id = tr.getAttribute('data-server-row')
            for (const td of tr.querySelectorAll(':scope > td')) {
                for (const child of td.querySelectorAll(':scope > *, [data-server-actions] > *, [data-server-player] > *')) {
                    if (!inside(box(child), box(td))) problems.push(`${id}: ${child.textContent || child.tagName} leaves its cell`)
                }
            }
            for (const icon of tr.querySelectorAll<HTMLElement>('[data-friend-icon]')) {
                if (!inside(box(icon), box(icon.closest('td')!))) problems.push(`${id}: the Friend icon leaves its cell`)
                if (icon.scrollWidth > icon.clientWidth) problems.push(`${id}: the Friend icon is cut off`)
            }
            const actions = [...tr.querySelectorAll('[data-server-actions] button')]
            if (!oneLine(actions)) problems.push(`${id}: the row buttons stack on two lines`)
            actions.forEach((a, i) => actions.slice(i + 1).forEach(b => {
                if (hit(box(a), box(b))) problems.push(`${id}: ${a.textContent || a.getAttribute('aria-label')} overlaps ${b.textContent || b.getAttribute('aria-label')}`)
            }))
        }
        for (const tr of document.querySelectorAll('tr[data-sync-group]')) {
            for (const counts of tr.querySelectorAll('[data-group-counts]')) {
                if (counts.getClientRects().length !== 1) problems.push(`the group counts wrap: ${counts.textContent}`)
            }
            const buttons = [...tr.querySelectorAll('[data-group-actions] button')]
            if (!oneLine(buttons)) problems.push('the group buttons stack on two lines')
            for (const list of tr.querySelectorAll('[data-group-counts]')) {
                for (const button of buttons) {
                    if (hit(box(list), box(button))) problems.push(`the group counts run into ${button.textContent}`)
                }
            }
            buttons.forEach((a, i) => buttons.slice(i + 1).forEach(b => {
                if (hit(box(a), box(b))) problems.push(`the group's ${a.textContent} overlaps ${b.textContent}`)
            }))
            for (const td of tr.querySelectorAll(':scope > td')) {
                for (const button of td.querySelectorAll('[data-group-actions] button')) {
                    if (!inside(box(button), box(td))) problems.push(`the group's ${button.textContent} leaves its cell`)
                }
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

                const counts = tables(page).locator('tr[data-sync-group="7"] [data-group-counts]')
                await expect(counts).toHaveText(['3 servers', '2 playing (1 friend)'])
                expect(await counts.evaluateAll(items => items.map(item => item.getClientRects().length))).toEqual([1, 1])

                await page.getByRole('main').evaluate(main => { main.scrollTop = main.scrollHeight })
                await expect.poll(async () => overlaps((await pill.boundingBox())!, (await last.boundingBox())!)).toBe(false)
                const pillBox = (await pill.boundingBox())!
                const lastBox = (await last.boundingBox())!
                expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(pillBox.y)

                const shellWidth = (await playing(page).locator('table').locator('xpath=..').boundingBox())!.width
                await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, route => route.abort())
                await page.goto(`${HARNESS}?width=${Math.round(shellWidth)}`)
                await expect(page.locator('table')).toHaveCount(1)
                await expect(page.locator('table').first().locator('thead th')).toHaveCount(7)
                await expect(page.locator('tr[data-server-row="s41"] [data-server-flag]')).toBeVisible()
                await expect(page.locator('tr[data-server-row="s41"] [data-watching]')).toBeVisible()
                await expect(page.locator('tr[data-server-row="s41"] [data-friend-icon]')).toHaveAttribute('aria-label', 'Friend')
                await expect(page.locator('tr[data-sync-member] [data-friend-icon]')).toHaveCount(10)
                await expect(page.locator('tr[data-server-row="s44"] [data-server-actions] button')).toHaveCount(3)
                await expect(page.locator('tr[data-server-row="s44"] [data-split-action]')).toHaveAttribute('data-split-action', 'play')
                await expect(page.locator('tr[data-server-row="s43"]')).toContainText('Not joinable')
                await expect(page.locator('tr[data-server-row="s42"]')).toContainText('Ask to play')
                await expect(page.locator('tr[data-sync-group="7"] [data-group-actions] button')).toHaveText(['Play together', ''])
                await expect(page.locator('tr[data-sync-member] [data-server-actions] button')).toHaveCount(12)
                expect(await page.locator('tr[data-sync-member] [data-server-actions] button').evaluateAll(
                    buttons => [...new Set(buttons.map(button => button.getAttribute('aria-label')?.split(' ')[0]))],
                )).toEqual(['Favorite'])
                expect(await harnessProblems(page)).toEqual([])
            })
        }
    }
})

