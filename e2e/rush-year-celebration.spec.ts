import { expect, test, type Locator, type Page } from '@playwright/test'
import type { Celebration, RushHeldTitle, RushWinners } from '../app/utils/api'
import { rushRatingFixture } from '../app/utils/fixtures/rushRatingFixtures'
import { historyAtPageEntry, horizontalOverflow } from './layout'
import { serveFixtureSet } from './mobile/fixtures/router'
import { VIEWER, syntheticId } from './mobile/fixtures/synthetic/people'
import { signedInStorage } from './mobile/fixtures/synthetic/session'

const SEEN_KEY = 'utbt:celebrationsSeen:v1'
const DAY_MS = 86_400_000
const OPENS = { timeout: 12_000 }
const STAYS_AWAY_MS = 3500
const ACCOUNT_WAIT_MS = 4000
const WINNER_ID = syntheticId(1)

const CUP: Celebration = {
  slug: 'test-cup',
  name: 'Test Cup',
  ends_at: '2027-12-30T22:59:00+00:00',
  final_score: { winner: 4, loser: 2 },
  message: null,
  podium: [
    {
      place: 1,
      team: {
        id: '00000000-0000-4000-b000-000000000001',
        name: 'Test Champions',
        members: [{ user: VIEWER.id, alias: VIEWER.alias, title: null }],
      },
    },
  ],
}

function awardedWinners(daysAgo: number): RushWinners {
  const winners = rushRatingFixture('winners')
  const asWinner = <Winner extends { user_id: string }>(winner: Winner): Winner =>
    winner.user_id === '101' ? { ...winner, user_id: WINNER_ID } : winner
  return {
    ...winners,
    holders: winners.holders.map((holder) => ({
      ...asWinner(holder),
      awarded_at: new Date(Date.now() - daysAgo * DAY_MS).toISOString(),
    })),
    periods: winners.periods.map((period) => ({ ...period, winners: period.winners.map(asWinner) })),
  }
}

function withoutYear(winners: RushWinners): RushWinners {
  return { ...winners, holders: winners.holders.filter(({ kind }) => kind !== 'year') }
}

function everyMonthWon(winners: RushWinners): RushWinners {
  const [month] = winners.periods[1].winners
  const months = Array.from({ length: 12 }, (_, index) => `2027-${String(12 - index).padStart(2, '0')}`)
  return {
    ...winners,
    periods: [winners.periods[0], ...months.map((key) => ({ key, kind: 'month' as const, winners: [month] }))],
  }
}

interface World {
  winners?: RushWinners | null
  cup?: Celebration | null
  cupReady?: Promise<void>
  winnersReady?: Promise<void>
  stateReady?: Promise<void>
  signedIn?: boolean
  held?: RushHeldTitle[]
  state?: Record<string, unknown>
  automated?: boolean
}

interface FakeApi {
  winnerReads: number
  state: Record<string, unknown>
}

async function serve(page: Page, world: World = {}): Promise<FakeApi> {
  const { winners = awardedWinners(3), cup = null, signedIn = false, held = [], automated = false } = world
  const api: FakeApi = { winnerReads: 0, state: { ...world.state } }
  if (!automated)
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }))
  await page.addInitScript(
    (storage) => {
      for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
    },
    { 'utbt:analyticsConsent:v1': 'denied', ...(signedIn ? signedInStorage() : {}) }
  )
  await serveFixtureSet(page, signedIn ? 'home-signed-in' : 'home')
  await page.route(/https:\/\/api\.utbt\.net\/.*/, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace(/\/$/, '')
    const reply = (data: unknown) => route.fulfill({ json: { success: true, data } }).catch(() => undefined)
    if (path === '/v2/rush/winners') {
      api.winnerReads += 1
      await world.winnersReady
      return winners ? reply(winners) : route.fulfill({ status: 500, json: { success: false, error: 'down' } })
    }
    if (path === '/tournaments/celebration') {
      await world.cupReady
      return reply({ celebration: cup })
    }
    if (signedIn && path === `/v2/rush/users/${VIEWER.id}`) {
      return reply({ ...rushRatingFixture('user'), user_id: VIEWER.id, held_titles: held })
    }
    if (signedIn && path === '/user_state') {
      if (request.method() === 'GET') {
        await world.stateReady
        return reply({ state: api.state, seen: {}, updated_at: null })
      }
      Object.assign(api.state, (request.postDataJSON() as { state: Record<string, unknown> }).state)
      return reply({})
    }
    return route.fallback()
  })
  return api
}

function popup(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Congratulations to the winner' })
}

function champions(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Congratulations to the champions' })
}

function prompt(page: Page): Locator {
  return page.locator('[data-rush-title-prompt]')
}

async function expectNoPopup(page: Page, api: FakeApi) {
  await expect.poll(() => api.winnerReads, OPENS).toBeGreaterThan(0)
  await page.waitForTimeout(STAYS_AWAY_MS)
  await expect(popup(page)).toHaveCount(0)
}

async function recordDialogs(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = []
    Object.assign(window, { dialogsSeen: seen })
    const record = () => {
      const open = [
        document.querySelector('[aria-labelledby="champions-title"]') && 'champions',
        document.querySelector('[aria-labelledby="rush-year-title"]') && 'year',
        document.querySelector('[data-rush-title-prompt]') && 'prompt',
      ]
        .filter(Boolean)
        .join('+')
      if (open && seen.at(-1) !== open) seen.push(open)
    }
    new MutationObserver(record).observe(document, { childList: true, subtree: true })
  })
}

function dialogsSeen(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { dialogsSeen: string[] }).dialogsSeen)
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => console.error('BROWSER PAGE ERROR:', error.message))
})

test('a visitor sees the rusher of the year once, with the result and the monthly titles', async ({ page }) => {
  const api = await serve(page)
  await page.goto('/')
  const dialog = popup(page)
  await expect(dialog).toBeVisible(OPENS)
  await expect(dialog.getByText('Rusher of the Year', { exact: true })).toBeVisible()
  await expect(dialog.locator('[data-champion-name]')).toHaveText('2027')
  await expect(dialog.getByRole('img', { name: 'Alpha' })).toBeVisible()
  await expect(dialog.getByText('Alpha', { exact: true })).toBeVisible()
  await expect(dialog.getByText('2027 Rusher of the Year', { exact: true })).toBeVisible()
  await expect(dialog).toContainText(/Yearly rating\s*21,875/)
  await expect(dialog).toContainText(/Maps counted\s*250/)
  await expect(dialog).toContainText(/Rusher of the Month\s*December/)
  await expect(dialog).toContainText(/Rising Rusher of the Month\s*November/)
  await expect(dialog).not.toContainText('Bravo')

  await dialog.getByRole('button', { name: 'Close' }).first().click()
  await expect(dialog).toHaveCount(0)
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), SEEN_KEY)).toEqual(['rush-2027'])

  api.winnerReads = 0
  await historyAtPageEntry(page)
  await page.goto('/news')
  await expectNoPopup(page, api)
})

test('the account remembers it on another device', async ({ page }) => {
  const api = await serve(page, { signedIn: true, state: { [SEEN_KEY]: ['rush-2027'] } })
  await page.goto('/')
  await expectNoPopup(page, api)
})

test('seeing it is stored on the account', async ({ page }) => {
  const api = await serve(page, { signedIn: true, state: { [SEEN_KEY]: ['older-cup'] } })
  await page.goto('/')
  await expect(popup(page)).toBeVisible(OPENS)
  await expect.poll(() => api.state[SEEN_KEY], OPENS).toEqual(['older-cup', 'rush-2027'])
})

for (const [name, winners] of [
  ['after 14 days', awardedWinners(14.01)],
  ['without a yearly winner', withoutYear(awardedWinners(3))],
  ['when the winners cannot be read', null],
] as const) {
  test(`nothing shows ${name}`, async ({ page }) => {
    const api = await serve(page, { winners })
    await page.goto('/')
    await expectNoPopup(page, api)
  })
}

test('it still shows on the last of the 14 days', async ({ page }) => {
  await serve(page, { winners: awardedWinners(13.9) })
  await page.goto('/')
  await expect(popup(page)).toBeVisible(OPENS)
})

test('an automated browser never sees it and asks for nothing', async ({ page }) => {
  await serve(page, { automated: true })
  const asked: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/v2/rush/winners?limit=26')) asked.push(request.url())
  })
  await page.goto('/')
  await page.waitForTimeout(STAYS_AWAY_MS)
  await expect(popup(page)).toHaveCount(0)
  expect(asked).toEqual([])
})

test('Past Winners opens the page on its tab', async ({ page }) => {
  await serve(page)
  await page.goto('/')
  await popup(page).getByRole('link', { name: 'Past Winners' }).click(OPENS)
  await expect(popup(page)).toHaveCount(0)
  await expect(page).toHaveURL(/\/rush-rating\?tab=winners$/)
  await expect(page.getByRole('main').getByRole('heading', { name: 'Current holders' })).toBeVisible()
})

test('Escape and Back close it, and the winner links to their profile', async ({ page }) => {
  await serve(page)
  await page.goto('/')
  await expect(popup(page)).toBeVisible(OPENS)
  await page.keyboard.press('Escape')
  await expect(popup(page)).toHaveCount(0)

  await page.evaluate((key) => localStorage.removeItem(key), SEEN_KEY)
  await historyAtPageEntry(page)
  await page.goto('/news')
  await expect(popup(page)).toBeVisible(OPENS)
  await page.goBack()
  await expect(popup(page)).toHaveCount(0)
  await expect(page).toHaveURL(/\/news$/)

  await page.evaluate((key) => localStorage.removeItem(key), SEEN_KEY)
  await page.goto('/')
  await popup(page).getByRole('link', { name: 'Alpha' }).last().click(OPENS)
  await expect(page).toHaveURL(new RegExp(`/players/${WINNER_ID}`))
  await expect(popup(page)).toHaveCount(0)
})

test('the champions come first, then the year, then the title prompt, never two at once', async ({ page }) => {
  const [held] = rushRatingFixture('user').held_titles
  await recordDialogs(page)
  await serve(page, { signedIn: true, cup: CUP, held: [{ ...held, selected: false }] })
  await page.goto('/')
  await expect(champions(page)).toBeVisible(OPENS)
  await page.waitForTimeout(STAYS_AWAY_MS)
  await expect(popup(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(popup(page)).toBeVisible(OPENS)
  await page.waitForTimeout(STAYS_AWAY_MS)
  await page.keyboard.press('Escape')
  await expect(prompt(page)).toBeVisible(OPENS)
  expect(await dialogsSeen(page)).toEqual(['champions', 'year', 'prompt'])
})

test('the title prompt waits for the year while the champions are still loading', async ({ page }) => {
  let release = () => {}
  const cupReady = new Promise<void>((resolve) => {
    release = resolve
  })
  const [held] = rushRatingFixture('user').held_titles
  await recordDialogs(page)
  const api = await serve(page, { signedIn: true, cupReady, held: [{ ...held, selected: false }] })
  await page.goto('/')
  await expectNoPopup(page, api)
  await expect(prompt(page)).toHaveCount(0)
  release()
  await expect(popup(page)).toBeVisible(OPENS)
  await page.keyboard.press('Escape')
  await expect(prompt(page)).toBeVisible(OPENS)
  expect(await dialogsSeen(page)).toEqual(['year', 'prompt'])
})

test('an open title prompt gives way to a year that arrives late', async ({ page }) => {
  let release = () => {}
  const winnersReady = new Promise<void>((resolve) => {
    release = resolve
  })
  const [held] = rushRatingFixture('user').held_titles
  await recordDialogs(page)
  await serve(page, { signedIn: true, winnersReady, held: [{ ...held, selected: false }] })
  await page.goto('/')
  await expect(prompt(page)).toBeVisible(OPENS)
  release()
  await expect(popup(page)).toBeVisible(OPENS)
  await page.keyboard.press('Escape')
  await expect(prompt(page)).toBeVisible(OPENS)
  expect(await dialogsSeen(page)).toEqual(['prompt', 'year', 'prompt'])
})

test('an account that turns out to have seen it while it waited is not shown it again', async ({ page }) => {
  let release = () => {}
  const stateReady = new Promise<void>((resolve) => {
    release = resolve
  })
  const api = await serve(page, { signedIn: true, stateReady, state: { [SEEN_KEY]: ['rush-2027'] } })
  await page.goto('/')
  await expect(page.locator('main')).toBeVisible(OPENS)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('open-patreon')))
  await expect(page.getByRole('heading', { name: 'Support UTBT' })).toBeVisible()
  await expect.poll(() => api.winnerReads, OPENS).toBeGreaterThan(0)
  await page.waitForTimeout(ACCOUNT_WAIT_MS + 1000)
  release()
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), SEEN_KEY)).toBe('["rush-2027"]')
  await page.keyboard.press('Escape')
  await expectNoPopup(page, api)
})

test('a year shown in another tab while this one waited is not shown again', async ({ page }) => {
  const api = await serve(page)
  await page.goto('/')
  await expect(page.locator('main')).toBeVisible(OPENS)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('open-patreon')))
  await expect(page.getByRole('heading', { name: 'Support UTBT' })).toBeVisible()
  await expect.poll(() => api.winnerReads, OPENS).toBeGreaterThan(0)
  await page.waitForTimeout(STAYS_AWAY_MS)
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify(['rush-2027'])), SEEN_KEY)
  await page.keyboard.press('Escape')
  await expectNoPopup(page, api)
})

test('a cup without a winner does not hold up the year', async ({ page }) => {
  await serve(page, { cup: { ...CUP, podium: [{ ...CUP.podium[0], place: 2 }] } })
  await page.goto('/')
  await expect(popup(page)).toBeVisible(OPENS)
})

test('its buttons have a 44 px target on a touch screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await serve(page)
  await page.goto('/')
  await expect(popup(page)).toBeVisible(OPENS)
  test.skip(!(await page.evaluate(() => matchMedia('(hover: none)').matches)), 'needs a touch screen')
  const buttons = [
    ...(await popup(page).getByRole('button', { name: 'Close' }).all()),
    popup(page).getByRole('link', { name: 'Past Winners' }),
  ]
  expect(buttons).toHaveLength(3)
  for (const button of buttons) {
    const missed = await button.evaluate((element) => {
      const { left, top, width, height } = element.getBoundingClientRect()
      const [x, y] = [left + width / 2, top + height / 2]
      return [
        [0, -21],
        [0, 21],
        [-21, 0],
        [21, 0],
      ].filter(([dx, dy]) => !element.contains(document.elementFromPoint(x + dx, y + dy)))
    })
    expect(missed).toEqual([])
  }
})

test('it waits for another open dialog to close', async ({ page }) => {
  let release = () => {}
  const winnersReady = new Promise<void>((resolve) => {
    release = resolve
  })
  const api = await serve(page, { winnersReady })
  await page.goto('/')
  await expect(page.locator('main')).toBeVisible(OPENS)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('open-patreon')))
  await expect(page.getByRole('heading', { name: 'Support UTBT' })).toBeVisible()
  release()
  await expectNoPopup(page, api)
  await page.keyboard.press('Escape')
  await expect(popup(page)).toBeVisible(OPENS)
})

test('reduced motion gets the still version at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await serve(page)
  await page.goto('/')
  const dialog = popup(page)
  await expect(dialog).toBeVisible(OPENS)
  const frame = () =>
    dialog.evaluate((element) => ({
      faded: [...element.querySelectorAll<HTMLElement>('p, dl, a, button')].filter(
        (part) => getComputedStyle(part).opacity !== '1'
      ).length,
      rays: getComputedStyle(element.querySelector('.champions-rays-fan')!).transform,
      confetti: [...element.querySelectorAll('.champions-confetti > span')].filter(
        (piece) => getComputedStyle(piece).opacity !== '0'
      ).length,
    }))
  const first = await frame()
  expect(first).toMatchObject({ faded: 0, confetti: 0 })
  await page.waitForTimeout(700)
  expect(await frame()).toEqual(first)
  const moving = await dialog.evaluate(
    (element) => element.getAnimations({ subtree: true }).filter(({ playState }) => playState === 'running').length
  )
  expect(moving).toBe(0)
})

for (const [name, width, height] of [
  ['a 360 px phone', 360, 640],
  ['a 4K screen', 3840, 2160],
] as const) {
  test(`everything fits on ${name}`, async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await serve(page, { winners: everyMonthWon(awardedWinners(3)) })
    await page.goto('/')
    const dialog = popup(page)
    await expect(dialog).toBeVisible(OPENS)
    await page.setViewportSize({ width, height })
    await testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' })

    const box = (await dialog.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(Math.abs(box.x * 2 + box.width - width)).toBeLessThanOrEqual(1)
    expect(box.y + box.height).toBeLessThanOrEqual(height)
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)

    for (const control of [
      dialog.getByRole('button', { name: 'Close' }).first(),
      dialog.getByRole('link', { name: 'Past Winners' }),
    ]) {
      await expect(control).toBeInViewport({ ratio: 1 })
    }
    const months = dialog.getByText(/January, February, .*December/)
    await months.scrollIntoViewIfNeeded()
    await expect(months).toBeInViewport({ ratio: 1 })
    const clipped = await dialog.evaluate((element) =>
      [...element.querySelectorAll('dl, dd, dt, p')]
        .filter((part) => part.scrollWidth - part.clientWidth > 1)
        .map((part) => part.textContent)
    )
    expect(clipped).toEqual([])
  })
}
