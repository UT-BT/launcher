import { expect, test, type Page } from '@playwright/test'
import type { DailyMapErrorCode, DailyMapStaffOverview } from '../app/utils/dailyMapApi'
import { dailyMapError, dailyMapFixture } from '../app/utils/fixtures/dailyMapFixtures'
import { horizontalOverflow } from './layout'

test.use({ timezoneId: 'America/New_York' })

const VIEWER = { id: '555555555555', alias: 'Rin' }
const ROLE_USER = 0
const ROLE_MODERATOR = 1
const ROLE_CUP_ADMIN = 3
const NOW = new Date('2027-02-02T21:00:00Z')
const NEXT_DAY = 'Wed, Feb 3, 2027'
const FREE_DAY = 'Thu, Feb 4, 2027'
const FORCED_DAY = 'Wed, Feb 10, 2027'

interface Write {
  method: string
  path: string
  body: unknown
}

interface Refusal {
  status: number
  error: string
  code?: DailyMapErrorCode
}

interface Server {
  role: number
  overview: DailyMapStaffOverview
  afterWrite: DailyMapStaffOverview | null
  loadFailure: Refusal | null
  refusal: Refusal | null
  dropWrite: boolean
  hold: Promise<void> | null
  reads: number
  writes: Write[]
  searches: string[]
  modules: string[]
}

const MAPS = [
  { name: 'CTF-BT-ExampleTwo', difficulty: 3, required_players: 1 },
  { name: 'CTF-BT-ExampleTeam', difficulty: 4, required_players: 2 },
  { name: 'CTF-BT-ExampleSecret', difficulty: 4, required_players: 1 },
  { name: 'CTF-BT-ExampleBroken', difficulty: 5, required_players: 1 },
  { name: "CTF-BT-(TST)Tester's+[v2]", difficulty: 5, required_players: 1 },
]

function refusalOf(code: DailyMapErrorCode): Refusal {
  const { status, body } = dailyMapError(code)
  return { status, error: body.error, code }
}

function failed({ error, code }: Refusal) {
  return { success: false, error, ...(code && { code }) }
}

async function mockApi(page: Page, overrides: Partial<Server> = {}): Promise<Server> {
  const server: Server = {
    role: ROLE_MODERATOR,
    overview: dailyMapFixture('admin'),
    afterWrite: null,
    loadFailure: null,
    refusal: null,
    dropWrite: false,
    hold: null,
    reads: 0,
    writes: [],
    searches: [],
    modules: [],
    ...overrides,
  }

  page.on('request', (request) => {
    if (/DailyMapSection|dailyMapPlan/.test(request.url())) server.modules.push(request.url())
  })
  await page.clock.setFixedTime(NOW)
  await page.addInitScript(() => {
    localStorage.setItem('utbt:analyticsConsent:v1', 'denied')
    localStorage.setItem('utbt:adminState:v1', JSON.stringify({ activeSection: 'daily-map' }))
    localStorage.setItem(
      'utbt:webAuth:v1',
      JSON.stringify({
        discordId: '555555555555',
        username: 'rin',
        avatar: '',
        accessToken: 'admin-token',
        refreshToken: 'admin-refresh',
        expiresAt: Date.parse('2030-01-01T00:00:00Z'),
      })
    )
  })

  await page.route(/https:\/\/(api|gateway)\.utbt\.net\/.*/, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.hostname === 'gateway.utbt.net') return route.fulfill({ json: [] })
    const path = url.pathname.replace(/\/$/, '')
    const method = request.method()

    if (path.startsWith('/admin/daily-map')) {
      if (method === 'GET') {
        server.reads += 1
        if (server.loadFailure) return route.fulfill({ status: server.loadFailure.status, json: failed(server.loadFailure) })
        return route.fulfill({ json: { success: true, data: server.overview } })
      }
      server.writes.push({ method, path, body: request.postDataJSON() })
      if (server.hold) await server.hold
      if (server.dropWrite) return route.abort()
      if (server.refusal) return route.fulfill({ status: server.refusal.status, json: failed(server.refusal) })
      if (server.afterWrite) server.overview = server.afterWrite
      return route.fulfill({ json: { success: true, data: server.overview } })
    }
    if (path === '/admin/maps') {
      const search = url.searchParams.get('search') ?? ''
      server.searches.push(url.search)
      const items = MAPS.filter((map) => map.name.toLowerCase().includes(search.toLowerCase()))
      return route.fulfill({ json: { success: true, data: { items } } })
    }
    if (path === '/users/me') {
      return route.fulfill({ json: { success: true, data: { ...VIEWER, utbt_role: server.role, twitch_url: null } } })
    }
    if (path === '/user_state') {
      return route.fulfill({ json: { success: true, data: { state: {}, seen: {}, updated_at: null } } })
    }
    if (path === '/launcher/activity/latest') {
      return route.fulfill({ status: 404, json: { success: false, error: 'Not found' } })
    }
    if (path === '/v2/summary') {
      const global = { newMaps: 0, newRecords: 0 }
      return route.fulfill({
        json: { success: true, data: { global, achievements: [], recentWorldRecords: [], newMaps: [], latestPatch: null } },
      })
    }
    return route.fulfill({ json: { success: true, data: [] } })
  })

  return server
}

async function openSection(page: Page) {
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Map of the Day', exact: true, level: 1 })).toBeVisible()
  const region = (name: string) => page.getByRole('region', { name, exact: true })
  return {
    today: region('Today'),
    next: region('Next'),
    days: region('The next 14 days'),
    never: region('Never pick'),
    settings: region('Settings'),
    day: (label: string) => region('The next 14 days').getByRole('listitem', { name: label, exact: true }),
    dialog: page.locator('[data-modal-backdrop]'),
  }
}

function changed(change: (overview: DailyMapStaffOverview) => void): DailyMapStaffOverview {
  const overview = dailyMapFixture('admin')
  change(overview)
  return overview
}

test('shows the running map, the secret next one, the plan and the exclusions', async ({ page }) => {
  await mockApi(page)
  const { today, next, days, day, never } = await openSection(page)

  await expect(today).toContainText('CTF-BT-Example')
  await expect(today).toContainText('4 of 10 players')
  await expect(today).toContainText('Tue, Feb 2, 2027 · started Tue, Feb 2, 1:00 PM your time, ends Wed, Feb 3, 1:00 PM')

  await expect(next).toContainText('CTF-BT-ExampleSecret')
  await expect(next).toContainText('Automatic')
  await expect(next).toContainText('Only staff can see this')
  await expect(next).toContainText(`${NEXT_DAY} · starts Wed, Feb 3, 1:00 PM your time`)

  await expect(days.getByRole('listitem')).toHaveCount(14)
  await expect(days).toContainText('Only staff can see this')
  await expect(day(FREE_DAY)).toContainText('Free')
  await expect(day(FORCED_DAY)).toContainText('CTF-BT-ExampleForced')
  await expect(day(FORCED_DAY)).toContainText('Forced')
  await expect(day(FORCED_DAY)).toContainText('by Alpha')

  const broken = never.getByRole('listitem', { name: 'CTF-BT-ExampleBroken' })
  await expect(broken).toContainText('Flag is missing')
  await expect(broken).toContainText('by Alpha')
})

test('a cancel needs a reason, says what it does and shows the cancelled day', async ({ page }) => {
  const server = await mockApi(page, {
    afterWrite: changed((overview) => {
      overview.today!.day.state = 'cancelled'
      overview.today!.cancel_reason = 'Flag is missing'
    }),
  })
  const { today, dialog } = await openSection(page)

  await today.getByRole('button', { name: 'Cancel this day' }).click()
  await expect(dialog).toContainText('Caps already made still count and nobody loses a streak.')
  const confirm = dialog.getByRole('button', { name: 'Cancel this day' })
  await expect(confirm).toBeDisabled()
  await dialog.getByPlaceholder('Reason').fill('   ')
  await expect(confirm).toBeDisabled()
  expect(server.writes).toEqual([])

  await dialog.getByPlaceholder('Reason').fill(' Flag is missing ')
  await confirm.click()

  await expect(dialog).toHaveCount(0)
  await expect(today).toContainText('Cancelled Tue, Feb 2, 2027.')
  await expect(today).toContainText('Reason: Flag is missing')
  await expect(today.getByRole('button', { name: 'Cancel this day' })).toHaveCount(0)
  expect(server.writes).toEqual([
    { method: 'POST', path: '/admin/daily-map/cancel', body: { day: '2027-02-02', reason: 'Flag is missing' } },
  ])
})

test('backing out of a cancel, a skip or an exclusion sends nothing', async ({ page }) => {
  const server = await mockApi(page)
  const { today, next, never, dialog } = await openSection(page)

  await today.getByRole('button', { name: 'Cancel this day' }).click()
  await dialog.getByRole('button', { name: 'Keep it running' }).click()
  await expect(dialog).toHaveCount(0)

  await next.getByRole('button', { name: 'Skip' }).click()
  await expect(dialog).toContainText('CTF-BT-ExampleSecret won’t run on Wed, Feb 3, 2027.')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  await never.getByLabel('Exclude a map').fill('two')
  await never.getByRole('button', { name: /CTF-BT-ExampleTwo/ }).click()
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  expect(server.writes).toEqual([])
})

test('a skip is sent once, however often it is clicked, and shows the new map', async ({ page }) => {
  let release = () => {}
  const server = await mockApi(page, {
    hold: new Promise<void>((resolve) => {
      release = resolve
    }),
    afterWrite: changed((overview) => {
      overview.next!.map.name = 'CTF-BT-ExampleTwo'
      overview.next!.source = 'new'
    }),
  })
  const { next, today, dialog } = await openSection(page)

  await next.getByRole('button', { name: 'Skip' }).click()
  await dialog.getByRole('button', { name: 'Skip map' }).evaluate((button: HTMLButtonElement) => {
    button.click()
    button.click()
  })
  await expect(dialog.getByRole('button', { name: 'Working…' })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeVisible()
  release()

  await expect(dialog).toHaveCount(0)
  await expect(next).toContainText('Skipped CTF-BT-ExampleSecret.')
  await expect(next).toContainText('CTF-BT-ExampleTwo')
  await expect(next).toContainText('New map')
  await expect(today.getByRole('button', { name: 'Cancel this day' })).toBeEnabled()
  expect(server.writes).toEqual([{ method: 'POST', path: '/admin/daily-map/skip', body: { day: '2027-02-03' } }])
})

test('a free day gets a map from a search over the active solo maps', async ({ page }) => {
  const server = await mockApi(page, {
    afterWrite: changed((overview) => {
      const map = { ...overview.next!.map, name: "CTF-BT-(TST)Tester's+[v2]" }
      overview.planned.unshift({ day: '2027-02-04', starts_at: '2027-02-04T18:00:00+00:00', source: 'forced', map, planned_by: 'Rin' })
    }),
  })
  const { day, dialog } = await openSection(page)

  await day(FREE_DAY).getByRole('button', { name: 'Force a map' }).click()
  await page.getByLabel(`Map for ${FREE_DAY}`).fill('CTF')
  const matches = page.getByRole('list', { name: 'Matching maps' })
  await expect(matches.getByRole('button')).toHaveCount(4)
  await expect(matches).not.toContainText('CTF-BT-ExampleTeam')
  expect(new URLSearchParams(server.searches[0]).get('active')).toBe('true')

  await matches.getByRole('button', { name: /Tester's/ }).click()
  await expect(dialog).toContainText(`CTF-BT-(TST)Tester's+[v2] will be Map of the Day on ${FREE_DAY}.`)
  await dialog.getByRole('button', { name: 'Force map' }).click()

  await expect(day(FREE_DAY)).toContainText("CTF-BT-(TST)Tester's+[v2]")
  await expect(day(FREE_DAY)).toContainText('by Rin')
  expect(server.writes).toEqual([
    { method: 'PUT', path: '/admin/daily-map/plan', body: { day: '2027-02-04', map: "CTF-BT-(TST)Tester's+[v2]" } },
  ])
})

test('forcing the next day names the automatic map it replaces', async ({ page }) => {
  await mockApi(page)
  const { day, dialog } = await openSection(page)

  await day(NEXT_DAY).getByRole('button', { name: 'Force a map' }).click()
  await page.getByLabel(`Map for ${NEXT_DAY}`).fill('broken')
  await page.getByRole('list', { name: 'Matching maps' }).getByRole('button').click()
  await expect(dialog).toContainText('It replaces CTF-BT-ExampleSecret.')
  await expect(dialog).toContainText('It is on the Never pick list, but it can still be forced.')
})

test('a forced map can be taken back', async ({ page }) => {
  const server = await mockApi(page, {
    afterWrite: changed((overview) => {
      overview.planned.shift()
    }),
  })
  const { day, dialog } = await openSection(page)

  await day(FORCED_DAY).getByRole('button', { name: 'Take back' }).click()
  await dialog.getByRole('button', { name: 'Take back' }).click()

  await expect(day(FORCED_DAY)).toContainText('Free')
  await expect(day(FORCED_DAY).getByRole('button', { name: 'Force a map' })).toBeEnabled()
  expect(server.writes).toEqual([{ method: 'DELETE', path: '/admin/daily-map/plan', body: { day: '2027-02-10' } }])
})

test('a map is excluded with a reason, and an excluded one is not offered again', async ({ page }) => {
  const server = await mockApi(page, {
    afterWrite: changed((overview) => {
      overview.exclusions.unshift({
        map: 'CTF-BT-ExampleSecret', reason: 'Too dark', excluded_by: 'Rin', excluded_at: '2027-02-02T21:00:00+00:00',
      })
      overview.next!.map.name = 'CTF-BT-ExampleTwo'
    }),
  })
  const { never, next, dialog } = await openSection(page)
  const search = never.getByLabel('Exclude a map')

  await search.fill('broken')
  await expect(never).toContainText('No active solo map to choose matches “broken”.')
  await search.fill('secret')
  await never.getByRole('list', { name: 'Matching maps' }).getByRole('button').click()
  await expect(dialog).toContainText('It is the next map, so another is drawn at once.')
  const confirm = dialog.getByRole('button', { name: 'Never pick' })
  await expect(confirm).toBeDisabled()
  await dialog.getByPlaceholder('Reason').fill('Too dark')
  await confirm.click()

  await expect(never.getByRole('listitem', { name: 'CTF-BT-ExampleSecret' })).toContainText('Too dark')
  await expect(next).toContainText('CTF-BT-ExampleTwo')
  expect(server.writes).toEqual([
    { method: 'POST', path: '/admin/daily-map/exclusions', body: { map: 'CTF-BT-ExampleSecret', reason: 'Too dark' } },
  ])
})

test('an exclusion can be lifted', async ({ page }) => {
  const server = await mockApi(page, {
    afterWrite: changed((overview) => {
      overview.exclusions = []
    }),
  })
  const { never, dialog } = await openSection(page)

  await never.getByRole('listitem', { name: 'CTF-BT-ExampleOld' }).getByRole('button', { name: 'Lift' }).click()
  await dialog.getByRole('button', { name: 'Lift' }).click()

  await expect(never).toContainText('No map is excluded.')
  expect(server.writes).toEqual([{ method: 'DELETE', path: '/admin/daily-map/exclusions', body: { map: 'CTF-BT-ExampleOld' } }])
})

test('the settings send only what changed, and offer no month that is over', async ({ page }) => {
  const stored = { goal_players: 10, goal_players_hard: 5, bonus_from: null }
  const server = await mockApi(page, {
    overview: changed((overview) => {
      overview.settings = stored
    }),
    afterWrite: changed((overview) => {
      overview.settings = { goal_players: 12, goal_players_hard: 5, bonus_from: '2027-03' }
    }),
  })
  const { settings } = await openSection(page)
  const save = settings.getByRole('button', { name: 'Save settings' })
  const month = settings.getByLabel('First month with a bonus')

  await expect(save).toBeDisabled()
  await expect(settings).toContainText('Days give no points until a month is set.')
  expect((await month.locator('option').allTextContents()).slice(0, 3)).toEqual(['No month yet', 'February 2027', 'March 2027'])
  await month.selectOption('2027-02')
  await expect(settings).toContainText('Every day of February 2027 gives points, also the days that are over.')

  await settings.getByLabel('Shared goal', { exact: true }).fill('0')
  await expect(settings).toContainText('A goal is a whole number of at least 1.')
  await expect(save).toBeDisabled()

  await settings.getByLabel('Shared goal', { exact: true }).fill('12')
  await month.selectOption('2027-03')
  await expect(settings).toContainText('Days give no points until March 2027.')
  await save.click()

  await expect(settings).toContainText('Settings saved.')
  await expect(save).toBeDisabled()
  expect(server.writes).toEqual([
    { method: 'PATCH', path: '/admin/daily-map/settings', body: { goal_players: 12, bonus_from: '2027-03' } },
  ])
})

test('a bonus month that has started can no longer be changed', async ({ page }) => {
  await mockApi(page)
  const { settings } = await openSection(page)

  await expect(settings.getByLabel('First month with a bonus')).toHaveValue('February 2027')
  await expect(settings.getByLabel('First month with a bonus')).toBeDisabled()
  await expect(settings).toContainText('Days give points since February 2027.')
})

test('a 409 shows its message and loads the current state again', async ({ page }) => {
  const server = await mockApi(page, { refusal: refusalOf('daily_map_day_changed') })
  const { next, dialog } = await openSection(page)

  await next.getByRole('button', { name: 'Skip' }).click()
  server.overview = changed((overview) => {
    overview.next!.map.name = 'CTF-BT-ExampleTwo'
  })
  const readsBefore = server.reads
  await dialog.getByRole('button', { name: 'Skip map' }).click()

  await expect(next.getByRole('alert')).toContainText(dailyMapError('daily_map_day_changed').body.error)
  await expect(next).toContainText('CTF-BT-ExampleTwo')
  await expect(dialog).toHaveCount(0)
  expect(server.reads).toBe(readsBefore + 1)
  expect(server.writes).toHaveLength(1)
})

test('a 409 on the settings goes back to the stored ones', async ({ page }) => {
  const server = await mockApi(page, { refusal: refusalOf('daily_map_bonus_month_started') })
  server.overview.settings.bonus_from = null
  const { settings } = await openSection(page)

  await settings.getByLabel('First month with a bonus').selectOption('2027-03')
  server.overview = changed((overview) => {
    overview.settings.bonus_from = '2027-02'
  })
  await settings.getByRole('button', { name: 'Save settings' }).click()

  await expect(settings.getByRole('alert')).toContainText(dailyMapError('daily_map_bonus_month_started').body.error)
  await expect(settings.getByLabel('First month with a bonus')).toHaveValue('February 2027')
})

test('a chosen month that ends while the page is open no longer blocks the goals', async ({ page }) => {
  const server = await mockApi(page, { refusal: refusalOf('daily_map_bonus_month_started') })
  server.overview.settings.bonus_from = null
  const { settings } = await openSection(page)
  const save = settings.getByRole('button', { name: 'Save settings' })

  await settings.getByLabel('Shared goal', { exact: true }).fill('12')
  await settings.getByLabel('First month with a bonus').selectOption('2027-03')
  await page.clock.setFixedTime(new Date('2027-04-01T00:00:01Z'))
  await save.click()

  await expect(settings.getByRole('alert')).toContainText(dailyMapError('daily_map_bonus_month_started').body.error)
  await expect(settings).toContainText('Days give no points until a month is set.')

  server.refusal = null
  await save.click()
  await expect(settings).toContainText('Settings saved.')
  expect(server.writes.map(({ body }) => body)).toEqual([{ goal_players: 12, bonus_from: '2027-03' }, { goal_players: 12 }])
})

test('a load that works after a refused action clears the earlier load error', async ({ page }) => {
  const server = await mockApi(page, { refusal: refusalOf('daily_map_day_changed') })
  const { next, dialog } = await openSection(page)
  const loadError = page.getByText('Couldn\'t load the Map of the Day')

  server.loadFailure = { status: 500, error: 'Try again later.' }
  await page.getByRole('button', { name: 'Refresh' }).click()
  await expect(loadError).toBeVisible()

  server.loadFailure = null
  await next.getByRole('button', { name: 'Skip' }).click()
  await dialog.getByRole('button', { name: 'Skip map' }).click()
  await expect(next.getByRole('alert')).toContainText('You see the current state now.')
  await expect(loadError).toHaveCount(0)
})

test('a write that got no answer loads the state again instead of offering a second try', async ({ page }) => {
  const server = await mockApi(page, { dropWrite: true })
  const { next, dialog } = await openSection(page)

  await next.getByRole('button', { name: 'Skip' }).click()
  server.overview = changed((overview) => {
    overview.next!.map.name = 'CTF-BT-ExampleTwo'
  })
  await dialog.getByRole('button', { name: 'Skip map' }).click()

  await expect(next.getByRole('alert')).toContainText('You see the current state now.')
  await expect(next).toContainText('CTF-BT-ExampleTwo')
  await expect(dialog).toHaveCount(0)
  expect(server.writes).toHaveLength(1)
})

test('another refusal keeps the dialog and the typed reason', async ({ page }) => {
  await mockApi(page, { refusal: { status: 404, error: 'This map does not exist.' } })
  const { never, dialog } = await openSection(page)

  await never.getByLabel('Exclude a map').fill('two')
  await never.getByRole('list', { name: 'Matching maps' }).getByRole('button').click()
  await dialog.getByPlaceholder('Reason').fill('Too dark')
  await dialog.getByRole('button', { name: 'Never pick' }).click()

  await expect(dialog).toContainText('This map does not exist.')
  await expect(dialog.getByPlaceholder('Reason')).toHaveValue('Too dark')
  await expect(dialog.getByRole('button', { name: 'Never pick' })).toBeEnabled()
})

test('before the first day the section works without a running and a next map', async ({ page }) => {
  await mockApi(page, { overview: dailyMapFixture('adminEmpty') })
  const { today, next, days, never } = await openSection(page)

  await expect(today).toContainText('No map is running today.')
  await expect(next).toContainText('No map is picked for the next day yet.')
  await expect(days.getByRole('listitem')).toHaveCount(14)
  await expect(days.getByRole('listitem').first()).toContainText('No map yet')
  await expect(never).toContainText('No map is excluded.')
  await expect(page.getByRole('button', { name: /^(Skip|Cancel this day)$/ })).toHaveCount(0)
})

test('a failed load offers a retry', async ({ page }) => {
  const server = await mockApi(page, { loadFailure: { status: 500, error: 'The plan is unavailable' } })
  await openSection(page)

  await expect(page.getByText("Couldn't load the Map of the Day: The plan is unavailable")).toBeVisible()
  await expect(page.getByRole('region', { name: 'Next', exact: true })).toHaveCount(0)
  server.loadFailure = null
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.getByRole('region', { name: 'Next', exact: true })).toContainText('CTF-BT-ExampleSecret')
  await expect(page.getByText("Couldn't load the Map of the Day")).toHaveCount(0)
})

for (const [name, role] of [['a player', ROLE_USER], ['a Cup Admin', ROLE_CUP_ADMIN]] as const) {
  test(`${name} never loads the section or its data`, async ({ page }) => {
    const server = await mockApi(page, { role })
    await page.goto('/admin')

    await expect(page.getByText("You don't have permission to view this section.")).toBeVisible()
    await expect(page.locator('select:has(option[value="daily-map"])')).toHaveCount(0)
    await page.waitForLoadState('networkidle')
    expect(server.reads).toBe(0)
    expect(server.modules).toEqual([])
    await expect(page.locator('body')).not.toContainText('CTF-BT-ExampleSecret')
  })
}

test('the audit log describes a skip in words', async ({ page }) => {
  await mockApi(page)
  await page.addInitScript(() => localStorage.setItem('utbt:adminState:v1', JSON.stringify({ activeSection: 'audit-logs' })))
  const entry = {
    id: 'audit-1', action: 'daily_map.skip', actor_id: VIEWER.id, actor_alias: VIEWER.alias, actor_role: ROLE_MODERATOR, actor_title: null,
    target_type: 'daily_map', target_id: '2027-02-03', target_alias: null, summary: 'Skipped a map', reason: null, ip: null,
    details: { before: { map: 'CTF-BT-ExampleSecret' }, after: { map: 'CTF-BT-ExampleTwo' } },
    created_at: '2027-02-02T20:00:00+00:00', reverts: null, reverted: false, can_rollback: false,
  }
  await page.route(/\/admin\/audit(\/count)?(\?|$)/, (route) =>
    route.fulfill({ json: { success: true, data: route.request().url().includes('/count') ? { count: 1 } : { items: [entry] } } })
  )
  await page.goto('/admin')

  await expect(
    page.getByText('Skipped CTF-BT-ExampleSecret for Wed, Feb 3, 2027, now CTF-BT-ExampleTwo').filter({ visible: true }).first()
  ).toBeVisible()
})

for (const viewport of [
  { width: 360, height: 780 },
  { width: 390, height: 844 },
  { width: 1920, height: 1080 },
]) {
  test(`the section fits ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await mockApi(page, {
      overview: changed((overview) => {
        overview.next!.map.name = 'CTF-BT-AVeryLongMapNameWithoutAnyBreakThatStillHasToFitOnAPhone-v2'
        overview.planned[0].map.name = 'CTF-BT-AnotherVeryLongMapNameWithoutAnyBreakThatHasToFit+[v3]'
        overview.exclusions[0].reason = 'A long reason that explains in detail why nobody should ever have to play this map again'
      }),
    })
    const { day } = await openSection(page)

    await day(FREE_DAY).getByRole('button', { name: 'Force a map' }).click()
    await page.getByLabel(`Map for ${FREE_DAY}`).fill('ctf')
    await expect(page.getByRole('list', { name: 'Matching maps' })).toBeVisible()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1)
    const cut = await page.getByRole('main').first().evaluate((main) =>
      [...main.querySelectorAll('section a, section p')].filter((element) => element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).display !== 'inline').map((element) => element.textContent)
    )
    expect(cut).toEqual([])
  })
}
