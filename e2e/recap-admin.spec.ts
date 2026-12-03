import { expect, test, type Page } from '@playwright/test'
import type { RecapAnalytics, RecapStatus } from '../app/utils/api'
import { ROLE } from '../app/utils/roles'
import { recapFixture, recapStatusFixture } from '../app/utils/fixtures/recapFixtures'
import { serveRecapApi } from './recapHarness'
import { person } from './mobile/fixtures/synthetic/people'
import { sessionRoutes } from './mobile/fixtures/synthetic/session'

const OWNER = person(3)
const MOST_VIEWED = recapFixture('full-pct')
const VIEWED = person(5)
const VISITOR = person(7)
const FIRST_LOAD = { timeout: 20_000 }
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }

type RecentItem = RecapAnalytics['recent']['items'][number]

function recentView(index: number, overrides: Partial<RecentItem> = {}): RecentItem {
  return {
    id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    viewer: { id: VISITOR.id, alias: VISITOR.alias },
    recap: { id: VIEWED.id, alias: VIEWED.alias },
    source: 'profile',
    furthest_slide: 'maps',
    finished: false,
    card_downloads: 0,
    link_copies: 0,
    started_at: '2026-12-20T10:00:00Z',
    last_seen_at: '2026-12-20T10:05:00Z',
    ...overrides,
  }
}

const ANALYTICS: RecapAnalytics = {
  year: 2026,
  totals: { views: 412, unique_viewers: 187, completion_rate: 0.634, card_downloads: 58, link_copies: 23 },
  players: { with_recap: 240, opened_own: 151 },
  drop_off: [
    { slide: 'summary', share: 0.634 },
    { slide: 'intro', share: 1 },
    { slide: 'maps', share: 0.82 },
    { slide: 'opening', share: 0.95 },
  ],
  sources: [
    { source: 'link', views: 97 },
    { source: 'popup', views: 205 },
    { source: 'profile', views: 110 },
  ],
  most_viewed: [
    { id: MOST_VIEWED.player.id, alias: MOST_VIEWED.player.alias, views: 64 },
    { id: VIEWED.id, alias: VIEWED.alias, views: 31 },
  ],
  recent: {
    items: [
      recentView(1, { viewer: null, source: 'link', furthest_slide: 'summary', finished: true, card_downloads: 2 }),
      recentView(2),
    ],
    next: 'cursor-page-2',
  },
}

const SECOND_PAGE: RecentItem[] = [
  recentView(3, { viewer: { id: OWNER.id, alias: OWNER.alias }, recap: { id: MOST_VIEWED.player.id, alias: MOST_VIEWED.player.alias }, source: 'switcher' }),
]

const OWNER_STATUS: RecapStatus = { ...recapStatusFixture('status-owner'), me: null }
const LIVE_STATUS: RecapStatus = { ...recapStatusFixture('status-live'), me: null }

async function openAdminHub(page: Page) {
  await page.addInitScript(() => localStorage.setItem('utbt:adminState:v1', JSON.stringify({ activeSection: 'news-management' })))
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'News', level: 1 })).toBeVisible(FIRST_LOAD)
}

async function serveAs(page: Page, status: RecapStatus, role = 0) {
  const api = await serveRecapApi(page.context(), { status, analytics: ANALYTICS, players: [MOST_VIEWED], viewer: OWNER })
  if (role !== 0) {
    const me = sessionRoutes(role, OWNER).find((route) => route.path === '/users/me')!
    const reply = me.reply as { json: unknown }
    await page.route('https://api.utbt.net/users/me', (route) => route.fulfill({ headers: CORS, json: reply.json }))
  }
  return api
}

function analytics(page: Page) {
  return page.locator('[data-recap-analytics]')
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => console.error('BROWSER PAGE ERROR:', error.message))
})

test.describe('the owner page', () => {
  test('shows the totals, the drop-off in story order, sources, most viewed and recent views', async ({ page }) => {
    const api = await serveAs(page, OWNER_STATUS)
    await page.goto('/admin/recap')

    await expect(page.getByRole('heading', { name: 'Recap', exact: true })).toBeVisible(FIRST_LOAD)
    await expect(analytics(page)).toHaveAttribute('data-recap-analytics', '2026', FIRST_LOAD)
    await expect(page.getByRole('combobox', { name: 'Year', exact: true })).toHaveValue('2026')
    expect(api.callsTo('GET', '/recap/admin/views').length).toBeGreaterThan(0)

    const totals = page.locator('[data-recap-totals] > div')
    for (const [label, value] of [['Views', '412'], ['Unique Viewers', '187'], ['Completion Rate', '63%'], ['Card Downloads', '58'], ['Link Copies', '23'], ['Players With a Recap', '240'], ['Opened Their Own', '151']]) {
      await expect(totals.filter({ has: page.getByText(label, { exact: true }) })).toContainText(value)
    }

    const bars = page.locator('[data-recap-drop-off] [data-slide]')
    await expect(bars).toHaveCount(4)
    expect(await bars.evaluateAll((rows) => rows.map((row) => row.getAttribute('data-slide')))).toEqual(['intro', 'opening', 'maps', 'summary'])
    await expect(bars.first()).toContainText('100%')
    await expect(bars.last()).toContainText('63%')

    const sources = page.locator('[data-recap-sources]')
    await expect(sources).toContainText('Popup')
    await expect(sources).toContainText('205')

    await expect(analytics(page).getByText(MOST_VIEWED.player.alias).first()).toBeVisible()
    await expect(analytics(page).getByText('Anonymous').first()).toBeVisible()
    await expect(analytics(page).getByText(VISITOR.alias).first()).toBeVisible()
  })

  test('loads the next page of recent views with the cursor', async ({ page }) => {
    await serveAs(page, OWNER_STATUS)
    const befores: (string | null)[] = []
    await page.route(/https:\/\/api\.utbt\.net\/recap\/admin\/views.*/, (route) => {
      const url = new URL(route.request().url())
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
      befores.push(url.searchParams.get('before'))
      const data = url.searchParams.get('before') === 'cursor-page-2'
        ? { ...ANALYTICS, recent: { items: SECOND_PAGE, next: null } }
        : ANALYTICS
      return route.fulfill({ headers: CORS, json: { success: true, data: { analytics: data } } })
    })
    await page.goto('/admin/recap')

    await expect(analytics(page)).toBeVisible(FIRST_LOAD)
    await expect(analytics(page).getByText(OWNER.alias)).toHaveCount(0)
    await page.getByRole('button', { name: 'Load more' }).click()
    await expect(analytics(page).getByText(OWNER.alias).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0)
    expect(befores[0]).toBeNull()
    expect(befores.filter((before) => before !== null)).toEqual(['cursor-page-2'])
    expect(befores.at(-1)).toBe('cursor-page-2')
  })

  test('opens a listed player\'s story', async ({ page }) => {
    await serveAs(page, OWNER_STATUS)
    await page.goto('/admin/recap')
    await expect(analytics(page)).toBeVisible(FIRST_LOAD)

    await analytics(page).getByRole('button', { name: 'Open' }).first().click()
    await expect(page).toHaveURL(new RegExp(`/recap/2026/${MOST_VIEWED.player.id}$`))
  })

  test('posts a recompute and shows the result', async ({ page }) => {
    const api = await serveAs(page, OWNER_STATUS)
    await page.goto('/admin/recap')
    await expect(analytics(page)).toBeVisible(FIRST_LOAD)

    const form = page.locator('[data-recap-recompute]')
    await form.getByRole('combobox', { name: 'Recompute year' }).selectOption('2026')
    await form.getByRole('textbox', { name: 'Player id' }).fill(MOST_VIEWED.player.id)
    await form.getByRole('checkbox', { name: 'Community too' }).check()
    await form.getByRole('button', { name: 'Recompute' }).click()

    await expect(form).toContainText(`Recomputed ${MOST_VIEWED.player.id} for 2026: tier ${MOST_VIEWED.tier}`)
    expect(api.callsTo('POST', '/recap/admin/recompute').map((call) => call.body)).toEqual([
      { year: 2026, user_id: MOST_VIEWED.player.id, community: true },
    ])
  })

  test('refuses a player id that is not digits without posting', async ({ page }) => {
    const api = await serveAs(page, OWNER_STATUS)
    await page.goto('/admin/recap')
    await expect(analytics(page)).toBeVisible(FIRST_LOAD)

    const form = page.locator('[data-recap-recompute]')
    await form.getByRole('textbox', { name: 'Player id' }).fill(VIEWED.alias)
    await form.getByRole('button', { name: 'Recompute' }).click()

    await expect(form).toContainText('Enter a player id: digits only.')
    expect(api.callsTo('POST', '/recap/admin/recompute')).toEqual([])
  })

  test('shows the server error from a failed recompute', async ({ page }) => {
    await serveAs(page, OWNER_STATUS)
    await page.route('https://api.utbt.net/recap/admin/recompute', (route) => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
      return route.fulfill({ status: 400, headers: CORS, json: { success: false, error: 'year must be a released year' } })
    })
    await page.goto('/admin/recap')
    await expect(analytics(page)).toBeVisible(FIRST_LOAD)

    const form = page.locator('[data-recap-recompute]')
    await form.getByRole('textbox', { name: 'Player id' }).fill(VIEWED.id)
    await form.getByRole('button', { name: 'Recompute' }).click()
    await expect(form).toContainText('year must be a released year')
  })
})

test.describe('who can reach the owner page', () => {
  test('a signed-in player without the owner flag gets the no-access card', async ({ page }) => {
    const api = await serveAs(page, LIVE_STATUS)
    await page.goto('/admin/recap')

    await expect(page.getByRole('heading', { name: 'Restricted' })).toBeVisible(FIRST_LOAD)
    await expect(page.getByRole('heading', { name: 'Recap', exact: true })).toHaveCount(0)
    expect(api.callsTo('GET', '/recap/admin/views')).toEqual([])
  })

  test('staff without the owner flag get the no-access card and no Recap entry in the admin nav', async ({ page }) => {
    const api = await serveAs(page, LIVE_STATUS, ROLE.ADMIN)
    await page.goto('/admin/recap')

    await expect(page.getByRole('heading', { name: 'Restricted' })).toBeVisible(FIRST_LOAD)
    await expect(page.getByRole('heading', { name: 'Recap', exact: true })).toHaveCount(0)
    expect(api.callsTo('GET', '/recap/admin/views')).toEqual([])

    await openAdminHub(page)
    await expect(page.getByRole('button', { name: 'Recap', exact: true })).toHaveCount(0)
    await expect(page.getByRole('option', { name: 'Recap', exact: true })).toHaveCount(0)
  })

  test('the owner\'s own admin nav has no Recap entry either', async ({ page }) => {
    await serveAs(page, OWNER_STATUS, ROLE.ADMIN)
    await openAdminHub(page)
    await expect(page.getByRole('button', { name: 'Recap', exact: true })).toHaveCount(0)
    await expect(page.getByRole('option', { name: 'Recap', exact: true })).toHaveCount(0)
  })
})
