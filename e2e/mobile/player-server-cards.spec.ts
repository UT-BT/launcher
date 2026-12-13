import { expect, test, type Locator, type Page } from '@playwright/test'
import { reopenOnDroppedModule } from './dev-server'
import { serveFixtureSet } from './fixtures/router'
import { crawlSurfaces, surfaceSteps } from './manifest'
import { capItAll } from './manifest/cap-it-all'
import { CONSENT_KEY } from './manifest/overlays'
import { players } from './manifest/players'
import { servers } from './manifest/servers'
import type { MobileRouteEntry } from './manifest/types'
import { settleLayout } from './settle'

const PHONE = { width: 390, height: 844 }
const LANDSCAPE_PHONE = { width: 844, height: 390 }
const DESKTOP_WIDTH = { width: 1920, height: 1080 }

async function open(page: Page, entry: MobileRouteEntry) {
    await page.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
    }, { [CONSENT_KEY]: 'denied', ...entry.storage })
    await serveFixtureSet(page, entry.fixtures!)
    const surface = crawlSurfaces('pr').find(candidate => candidate.id === entry.view)
    if (!surface) throw new Error(`no crawl surface for ${entry.view}`)
    const { path, steps } = surfaceSteps(surface)
    await reopenOnDroppedModule(page, async () => {
        await page.goto(path)
        for (const step of steps) await step(page)
    })
    await settleLayout(page)
}

async function cardsShown(page: Page, name: string): Promise<Locator> {
    const list = page.getByRole('main').getByRole('list', { name })
    await expect(list, `${name} render as cards`).toBeVisible()
    await expect(page.getByRole('main').getByRole('table')).toHaveCount(0)
    return list.getByRole('listitem')
}

async function openPanel(card: Locator) {
    const chevron = card.getByRole('button', { name: 'Details' })
    await chevron.tap()
    await expect(chevron).toHaveAttribute('aria-expanded', 'true')
}

async function serverCards(page: Page): Promise<Locator> {
    const main = page.getByRole('main')
    const lists = main.getByRole('list', { name: /^(Playing now|Free)$/ })
    await expect(main.getByRole('list', { name: 'Playing now', exact: true }), 'Playing now renders as cards').toBeVisible()
    await expect(main.getByRole('list', { name: 'Free', exact: true }), 'Free renders as cards').toBeVisible()
    await expect(main.getByRole('table')).toHaveCount(0)
    return lists.getByRole('listitem')
}

function panelValue(card: Locator, label: string): Locator {
    return card.getByRole('term').filter({ hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::dd[1]')
}

test.describe('Players, Cap It All and Servers cards', () => {
    test.use({ viewport: PHONE, contextOptions: { screen: PHONE } })

    test('a server card stacks the map, the player or Free, the flag, the star and the watching count, with no Play or Watch', async ({ page }) => {
        await open(page, servers)
        const cards = await serverCards(page)
        const flag = (name: string) => page.getByRole('img', { name, exact: true })
        const card = cards.filter({ has: page.locator('[data-server-row]') }).filter({ hasText: 'FuriumMineCE2' })
            .filter({ has: flag('United Kingdom · Certified Server #1') })
        await expect(card).toHaveCount(1)
        await expect(card.locator('[data-server-player]')).toHaveText(/^gxls.*\+1\s*2\/2$/)
        await expect(card.locator('[data-server-type]')).toHaveText('Certified')
        await expect(card.getByRole('button', { name: /^Favorite / })).toBeVisible()
        await expect(card.getByRole('button', { name: /^(Play|Watch|Details)$/ })).toHaveCount(0)
        await expect(page.getByText('UTBT Spectator Bot')).toHaveCount(0)

        await card.getByRole('img', { name: 'United Kingdom · Certified Server #1' }).tap()
        await expect(page.getByText('United Kingdom · Certified Server #1', { exact: true })).toBeVisible()

        const watching = card.getByRole('button', { name: '2 watching' })
        await expect(watching).toBeVisible()
        const box = (await watching.boundingBox())!
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
        await watching.tap()
        const menu = page.getByRole('menu')
        await expect(menu).toBeVisible()
        await expect(menu).toContainText('2 spectators')
        await expect(menu.getByRole('menuitem', { name: 'UTBT Spectator Bot' })).toHaveCount(2)
        await page.keyboard.press('Escape')
        await expect(menu).toHaveCount(0)

        const free = cards.filter({ hasText: 'PisoMojado' })
        await expect(free.getByRole('img', { name: 'Germany · Certified Server #7', exact: true })).toBeVisible()
        await expect(free.locator('[data-server-free]')).toHaveText('Free')
        await expect(free.locator('[data-server-type]')).toHaveCount(0)
    })

    test('a server card takes its type label and lock from the server fields, not the name', async ({ page }) => {
        await open(page, servers)
        const cards = await serverCards(page)
        const lock = 'Password required'

        const locked = cards.filter({ hasText: lock })
        await expect(locked).toHaveCount(1)
        await expect(locked.getByRole('img', { name: 'US Seattle · Certified Server #4', exact: true })).toBeVisible()
        await expect(locked.getByText(lock, { exact: true })).toBeVisible()
        await expect(locked.getByRole('img', { name: lock })).toHaveCount(0)
        await expect(locked.locator('[data-server-type]')).toHaveText('Casual')
        await expect(locked.locator('[data-server-free]')).toHaveText('Free')
        await expect(locked.getByText('0/12', { exact: true })).toBeVisible()

        const duel = cards.filter({ has: page.locator('[data-server-type]', { hasText: /^Duel$/ }) })
            .filter({ has: page.getByRole('img', { name: 'Germany · Duel Server #1', exact: true }) })
        await expect(duel).toHaveCount(1)
        await expect(duel.getByText(lock)).toHaveCount(0)
    })

    test('servers sit in Playing now and Free on the cards as in the tables, with no sort control', async ({ page }) => {
        await open(page, servers)
        await serverCards(page)
        const playing = page.getByRole('main').getByRole('list', { name: 'Playing now', exact: true }).getByRole('listitem')
        await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveCount(0)
        const headings = page.getByRole('main').getByRole('heading', { level: 2 })
        await expect(headings).toHaveText([/^Playing now · \d+ players on \d+ servers$/, /^Free · \d+ servers$/])
        const order = async () => page.getByRole('main').locator('[data-server-row], [data-server-section]').evaluateAll(nodes =>
            nodes.slice(0, 6).map(node => node.getAttribute('data-server-row') ?? node.getAttribute('data-server-section')))
        const onCards = await order()
        expect(onCards[0]).toBe('playing')
        await expect(playing.first().locator('[data-server-player]')).toBeVisible()

        await page.setViewportSize(DESKTOP_WIDTH)
        await expect(page.getByRole('main').getByRole('table')).toHaveCount(2)
        expect(await order()).toEqual(onCards)
    })

    test('players sort by a field picked on the cards, and the face holds rank, player, points and world records', async ({ page }) => {
        await open(page, players)
        const cards = await cardsShown(page, 'Players')
        const first = cards.first()
        await expect(first).toContainText('#1')
        await expect(first).toContainText('pts')
        await expect(first).toContainText('WRs')
        await openPanel(first)
        await expect(first.getByRole('term')).toHaveText(['Role', 'Champion', 'Gold', 'Silver', 'Bronze', 'Member Since'])
        await expect(panelValue(first, 'Champion')).toHaveText(/^\d[\d,]*$/)
        await expect(panelValue(first, 'Member Since')).not.toBeEmpty()

        const field = page.getByRole('combobox', { name: 'Sort by' })
        const direction = page.getByRole('button', { name: /^(Ascending|Descending)$/ })
        await expect(field).toHaveValue('rank')
        await expect(direction).toHaveText('Ascending')
        await expect(field.getByRole('option')).toHaveText([
            'Rank', 'Player', 'Points', 'World Records', 'Champion', 'Gold', 'Silver', 'Bronze', 'Member Since',
        ])

        const sorted = page.waitForRequest(request => {
            const url = new URL(request.url())
            return url.pathname.startsWith('/v2/players') && url.searchParams.get('sort') === 'world_records'
                && url.searchParams.get('order') === 'desc'
        })
        await field.selectOption('world_records')
        await sorted
        await expect(direction).toHaveText('Descending')

        await page.setViewportSize(DESKTOP_WIDTH)
        await expect(page.getByRole('main').getByRole('columnheader', { name: 'World Records' })).toHaveAttribute('aria-sort', 'descending')
    })

    test('the Cap It All face keeps the total and certified percentage, and the panel holds the other breakdowns', async ({ page }) => {
        await open(page, capItAll)
        const card = (await cardsShown(page, 'Cap It All leaderboard')).first()
        await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveCount(0)
        await expect(card).toContainText(/Certified \d+\.\d{2}%/)
        await openPanel(card)
        await expect(card.getByRole('term')).toHaveText(['Certified', 'Non-certified', 'Team Maps'])
    })

    test('tapping a player or Cap It All card body opens the player', async ({ page }) => {
        for (const [entry, name] of [[players, 'Players'], [capItAll, 'Cap It All leaderboard']] as const) {
            await open(page, entry)
            const card = (await cardsShown(page, name)).first()
            const href = await card.locator('a[href^="/players/"]').first().getAttribute('href')
            expect(href, `${name}: the card links its player`).toBeTruthy()
            await card.getByText('#1', { exact: true }).tap()
            await expect(page).toHaveURL(new RegExp(`${href!}$`))
        }
    })
})

test.describe('Players on a landscape phone', () => {
    test.use({ viewport: LANDSCAPE_PHONE, contextOptions: { screen: LANDSCAPE_PHONE } })

    test('the table keeps its shown columns instead of switching to cards for the hidden ones', async ({ page }) => {
        await open(page, players)
        const table = page.getByRole('main').getByRole('table')
        await expect(table).toBeVisible()
        await expect(page.getByRole('main').getByRole('list', { name: 'Players' })).toHaveCount(0)
        await expect(table.getByRole('columnheader')).toHaveCount(5)
        await expect(table.getByRole('columnheader', { name: 'Member Since' })).toHaveCount(0)
    })
})
