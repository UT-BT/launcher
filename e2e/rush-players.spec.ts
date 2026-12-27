import { expect, test, type Page } from '@playwright/test'
import { horizontalOverflow } from './layout'
import { mockApi } from './sidebarRail'

const OLD_STATE_KEY = 'utbt:playersState:v1'
const TUTORIAL_KEY = 'utbt:playersPageTutorial:v1'

function player(id: number, alias: string, rush: Record<string, unknown>) {
    return {
        id: String(id), alias, registered_at: '2024-01-01T00:00:00Z', utbt_role: 0, active_title: null,
        banned: false, ban_reason: null, ban_expires: null,
        rank: 900 + id, points: 7700 + id, world_records: id, champion_medals: 0, gold_medals: 0,
        silver_medals: 0, bronze_medals: 0, certified_caps: 5, ...rush,
    }
}

const ROWS = [
    player(1, 'Alpha', { rush_rank: 1, rush_rating: 19324.3 }),
    player(2, 'Bravo', { rush_rank: 1204, rush_rating: 812.6 }),
    player(3, 'Charlie', { rush_rank: null, rush_rating: 0 }),
    player(4, 'Delta', {}),
]

async function openPlayers(page: Page, storage: Record<string, unknown> = {}) {
    const lists: URLSearchParams[] = []
    await page.addInitScript(entries => {
        localStorage.setItem('utbt:analyticsConsent:v1', 'denied')
        for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value))
    }, { [TUTORIAL_KEY]: { seen: true, version: 1 }, ...storage })
    await mockApi(page)
    await page.route(/https:\/\/api\.utbt\.net\/v2\/players\/.*/, async route => {
        const url = new URL(route.request().url())
        if (url.pathname.includes('/count')) return route.fulfill({ json: { success: true, data: { count: ROWS.length } } })
        lists.push(url.searchParams)
        return route.fulfill({ json: { success: true, data: ROWS } })
    })
    await page.goto('/players')
    await expect(page.getByText('Alpha', { exact: true })).toBeVisible()
    return lists
}

function asked(lists: URLSearchParams[]) {
    return [...new Set(lists.map(query => `${query.get('sort')} ${query.get('order')}`))]
}

test.describe('Players table', () => {
    test.use({ viewport: { width: 1920, height: 1080 }, hasTouch: false, isMobile: false })

    test('ranks by Rush Rank by default and shows the rank and the rating', async ({ page }) => {
        const lists = await openPlayers(page)

        expect(asked(lists)).toEqual(['rush_rank asc'])
        await expect(page.getByRole('columnheader')).toHaveText(['Rush Rank', 'Player', 'Role', 'Rush Rating', 'World Records'])
        await expect(page.getByRole('columnheader', { name: 'Rush Rank' })).toHaveAttribute('aria-sort', 'ascending')
        const cells = (alias: string) => page.getByRole('row').filter({ hasText: alias }).getByRole('cell')
        for (const [alias, rank, rating] of [['Alpha', '#1', '19,324'], ['Bravo', '#1,204', '813'], ['Charlie', '—', '—'], ['Delta', '—', '—']]) {
            await expect(cells(alias).nth(0)).toHaveText(rank)
            await expect(cells(alias).nth(3)).toHaveText(rating)
        }
    })

    test('sorts by Rush Rating, highest first', async ({ page }) => {
        const lists = await openPlayers(page)
        await page.getByRole('button', { name: 'Rush Rating' }).click()

        await expect.poll(() => asked(lists).at(-1)).toBe('rush_rating desc')
        await expect(page.getByRole('columnheader', { name: 'Rush Rating' })).toHaveAttribute('aria-sort', 'descending')
    })

    test('opens on the new columns and sort with state stored for the old rank and points', async ({ page }) => {
        const lists = await openPlayers(page, {
            [OLD_STATE_KEY]: {
                sortBy: 'points',
                sortDir: 'desc',
                columnOrder: ['points', 'rank', 'player'],
                columnVisibility: { rank: true, player: true, points: true },
                pageSizePreference: 25,
            },
        })

        expect(asked(lists)).toEqual(['rush_rank asc'])
        await expect(page.getByRole('columnheader')).toHaveText(['Rush Rank', 'Player', 'Role', 'Rush Rating', 'World Records'])
    })

    test('names the new columns in the tutorial', async ({ page }) => {
        await openPlayers(page)
        await page.getByRole('button', { name: 'Restart Players tutorial' }).click()
        const tutorial = page.getByRole('dialog', { name: 'Players page tutorial' })
        await tutorial.getByRole('button', { name: /next/i }).click()
        await tutorial.getByRole('button', { name: /next/i }).click()

        await expect(tutorial).toContainText('Rush Rank')
        await expect(tutorial).toContainText('Rush Rating')
        await expect(tutorial).not.toContainText(/\bpoints\b/i)
    })
})

test.describe('Players cards', () => {
    test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

    test('name the rank and the rating and show a dash without them', async ({ page }) => {
        await openPlayers(page)
        const cards = page.getByRole('list', { name: 'Players' }).getByRole('listitem')

        await expect(cards.nth(0)).toContainText(/#1\s*Rush Rank.*Alpha.*19,324\s*Rush Rating/)
        await expect(cards.nth(2)).toContainText(/—\s*Rush Rank.*Charlie.*—\s*Rush Rating/)
        await expect(cards.nth(3)).toContainText(/—\s*Rush Rank.*Delta.*—\s*Rush Rating/)
        await expect(page.getByRole('main').getByText(/\b(pts|points)\b/i)).toHaveCount(0)
        await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue('rush_rank')
        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
        await page.screenshot({ path: test.info().outputPath('players-360.png') })
    })
})
