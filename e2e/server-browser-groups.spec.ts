import { expect, test, type Page } from '@playwright/test'
import { horizontalOverflow } from './layout'
import { mockApi } from './sidebarRail'

const person = (id: string, name: string, isSpectator = false) => ({
    id, name, alias: name, ping: 60, time: 300, team: 0, deaths: 0, is_spectator: isSpectator, active_title: null,
})

const row = (id: string, hostname: string, extra: Record<string, unknown>) => ({
    id, ip: '192.0.2.10', hostport: 7777, hostname, map_name: 'CTF-BT-Solo', max_players: 12, player_count: 0, spectators: 0,
    players: [], ruleset: 'certified', region: 'Germany', tournament: false, password_protected: false, ...extra,
})

const TOGETHER = { id: 7, map_name: 'CTF-BT-Together', member_count: 3 }
const SPLIT = { id: 9, map_name: 'CTF-BT-One', member_count: 2 }

const SERVERS = [
    row('solo-busy', 'Solo Busy', { player_count: 5 }),
    row('alpha', 'Linked Alpha', {
        map_name: 'CTF-BT-Together', player_count: 2, spectators: 1, sync_group: TOGETHER,
        players: [person('11', 'Ann'), person('12', 'Bob'), person('13', 'Sid', true)],
    }),
    row('bravo', 'Linked Bravo', { map_name: 'CTF-BT-Together', player_count: 1, sync_group: TOGETHER, players: [person('14', 'Cat')] }),
    row('one', 'Split One', {
        map_name: 'CTF-BT-One', player_count: 2, max_players: 2, sync_group: SPLIT, players: [person('15', 'Dan'), person('16', 'Eve')],
    }),
    row('two', 'Split Two', { map_name: 'CTF-BT-Two', player_count: 1, max_players: 1, sync_group: SPLIT, players: [person('17', 'Fay')] }),
    row('solo-empty', 'Solo Empty', {}),
]

async function openServers(page: Page) {
    await page.addInitScript(() => {
        localStorage.setItem('utbt:serversPageTutorial:v1', JSON.stringify({ seen: true, version: 1 }))
    })
    await mockApi(page)
    await page.route(/https:\/\/gateway\.utbt\.net\/server-info\/?(\?.*)?$/, route => route.fulfill({ json: SERVERS }))
    await page.goto('/servers')
    await expect(page.getByRole('heading', { name: 'Servers', level: 1 })).toBeVisible()
}

async function tableOrder(page: Page): Promise<string[]> {
    const table = page.getByRole('main').getByRole('table')
    await expect(table.getByText('Solo Empty')).toBeVisible()
    return table.locator('tbody > tr').evaluateAll(rows => rows.map(tr => {
        const group = tr.getAttribute('data-sync-group')
        if (group) return `group ${group}`
        const name = tr.querySelector('span[title]')?.getAttribute('title') ?? ''
        return tr.hasAttribute('data-sync-member') ? `  ${name}` : name
    }))
}

test.describe('desktop', () => {
    test.skip(({ isMobile }) => isMobile, 'desktop layout only')

    test('linked servers show as one block under a header and stay together when the sort flips', async ({ page }) => {
        await openServers(page)
        const table = page.getByRole('main').getByRole('table')

        expect(await tableOrder(page)).toEqual([
            'Solo Busy', 'group 7', '  Linked Alpha', '  Linked Bravo', 'group 9', '  Split One', '  Split Two', 'Solo Empty',
        ])
        const together = table.locator('tr[data-sync-group="7"]')
        await expect(together).toContainText('Together')
        await expect(together).toContainText('3 players on 3 servers')
        await expect(together.getByRole('img', { name: 'Synced group' })).toBeVisible()
        const split = table.locator('tr[data-sync-group="9"]')
        await expect(split).toContainText('Synced group')
        await expect(split).toContainText('3 players on 2 servers')
        await expect(page.getByText('Currently 11 players on 6 servers')).toBeVisible()

        await table.getByRole('button', { name: 'Players' }).click()
        expect(await tableOrder(page)).toEqual([
            'Solo Empty', 'group 9', '  Split Two', '  Split One', 'group 7', '  Linked Bravo', '  Linked Alpha', 'Solo Busy',
        ])
    })

    test('the Synced filter shows only grouped servers', async ({ page }) => {
        await openServers(page)
        await page.getByRole('button', { name: 'Filters' }).click()
        await page.getByRole('checkbox', { name: 'Synced' }).check()

        await expect(page.getByRole('main').getByRole('table').getByText('Solo Busy')).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'Remove Synced filter On' })).toBeVisible()
        const table = page.getByRole('main').getByRole('table')
        await expect(table.locator('tbody > tr')).toHaveCount(6)
        await expect(table.locator('tr[data-sync-group]')).toHaveCount(2)
    })

    test('group details list the group players together and how to get in', async ({ page }) => {
        await openServers(page)
        const table = page.getByRole('main').getByRole('table')

        const togetherDetails = table.locator('tr[data-sync-group="7"]').getByRole('button', { name: 'Group details' })
        await togetherDetails.click()
        await expect(togetherDetails).toHaveAttribute('aria-expanded', 'true')
        const detail = page.locator(`#${await togetherDetails.getAttribute('aria-controls')}`)
        const players = detail.locator('section').filter({ has: page.getByRole('heading', { name: 'Players' }) })
        const spectators = detail.locator('section').filter({ has: page.getByRole('heading', { name: 'Spectators' }) })
        await expect(players).toContainText('3')
        for (const name of ['Ann', 'Bob', 'Cat']) await expect(players.getByText(name, { exact: true })).toBeVisible()
        await expect(players.getByText('Sid', { exact: true })).toHaveCount(0)
        await expect(spectators.getByText('Sid', { exact: true })).toBeVisible()
        await expect(detail).toContainText('Linked servers')
        await expect(detail).toContainText('Joining any server in this group with a free slot puts you in the group.')
        await expect(detail.getByRole('button', { name: /^Join / })).toHaveCount(0)

        const splitDetails = table.locator('tr[data-sync-group="9"]').getByRole('button', { name: 'Group details' })
        await splitDetails.click()
        const full = page.locator(`#${await splitDetails.getAttribute('aria-controls')}`)
        await expect(full).toContainText(
            'Every server in this group is full. Join a free server of the same type, vote this map, then type !sync join <name>.',
        )
    })
})

test('on a 360 px phone each group is one card with its servers inside and nothing scrolls sideways', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await openServers(page)
    const list = page.getByRole('list', { name: 'Servers' })
    await expect(list).toBeVisible()
    const cards = list.locator(':scope > [role="listitem"]')
    const groupCard = cards.filter({ has: page.locator('[data-sync-group="7"]') })
    await expect(groupCard).toContainText('3 players on 3 servers')
    await expect(groupCard).toContainText('Linked Alpha')
    await expect(groupCard).toContainText('Linked Bravo')
    await expect(cards).toHaveCount(4)
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)

    await groupCard.getByRole('button', { name: 'Details' }).click()
    await expect(groupCard).toContainText('Sid')
    await expect(groupCard).toContainText('Joining any server in this group with a free slot puts you in the group.')
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
})
