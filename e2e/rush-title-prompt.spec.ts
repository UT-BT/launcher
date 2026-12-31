import { expect, test, type Locator, type Page } from '@playwright/test'
import { historyAtPageEntry } from './layout'
import { rushRatingFixture } from '../app/utils/fixtures/rushRatingFixtures'
import { fixtureSetNamed } from './mobile/fixtures/index'
import { replyFor } from './mobile/fixtures/data'
import { serveFixtureSet } from './mobile/fixtures/router'
import { TITLE, VIEWER } from './mobile/fixtures/synthetic/people'
import { sessionRoutes, signedInStorage } from './mobile/fixtures/synthetic/session'
import type { Celebration, RushHeldTitle, UserSummary } from '../app/utils/api'

const API_HOSTS = /https:\/\/(api|gateway)\.utbt\.net\/.*/
const ASKED_KEY = 'utbt:rushTitlesAsked:v1'
const OPENS = { timeout: 12_000 }
const STAYS_AWAY_MS = 3000

const MONTHLY = rushRatingFixture('user').held_titles.find((held) => held.kind === 'month')!
const YEARLY = rushRatingFixture('user').held_titles.find((held) => held.kind === 'year')!
const MONTHLY_NAME = 'Rusher of the Month'
const YEARLY_NAME = '2027 Rusher of the Year'

interface Account {
  held: RushHeldTitle[]
  state?: Record<string, unknown>
  celebration?: Celebration
  celebrationReady?: Promise<void>
  automated?: boolean
  failAssign?: boolean
  assignReady?: Promise<void>
}

interface FakeApi {
  assigned: (string | null)[]
  rushReads: number
  account: Account
}

const CELEBRATION: Celebration = {
  slug: 'test-cup',
  name: 'Test Cup',
  ends_at: '2027-11-15T22:59:00+00:00',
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

const waiting = (held: RushHeldTitle): RushHeldTitle => ({ ...held, selected: false })
const worn = (held: RushHeldTitle): RushHeldTitle => ({ ...held, selected: true })

async function signIn(page: Page, account: Account): Promise<FakeApi> {
  const api: FakeApi = { assigned: [], rushReads: 0, account }
  account.state ??= {}
  const activeTitle = () => account.held.find((held) => held.selected)?.title ?? TITLE
  const summary = (
    replyFor(fixtureSetNamed('home-signed-in')!, new URL(`https://api.utbt.net/v2/summary/user/${VIEWER.id}`))!
      .json as { data: UserSummary }
  ).data

  if (!account.automated) {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }))
  }
  await page.addInitScript((storage) => {
    localStorage.setItem('utbt:analyticsConsent:v1', 'denied')
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value)
  }, signedInStorage())
  await serveFixtureSet(page, 'home-signed-in')
  await page.route(API_HOSTS, async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname.replace(/\/$/, '')
    const reply = (data: unknown) => route.fulfill({ json: { success: true, data } })

    if (path === `/v2/rush/users/${VIEWER.id}`) {
      api.rushReads += 1
      return reply({ ...rushRatingFixture('user'), user_id: VIEWER.id, held_titles: account.held })
    }
    if (path === '/v2/titles/assign') {
      const { title_id } = request.postDataJSON() as { title_id: string | null }
      api.assigned.push(title_id)
      await account.assignReady
      if (account.failAssign) return route.fulfill({ status: 500, json: { success: false, reason: 'unavailable' } })
      account.held = account.held.map((held) => ({ ...held, selected: held.title.id === title_id }))
      return reply({})
    }
    if (path === '/user_state') {
      if (request.method() !== 'GET') {
        Object.assign(account.state!, (request.postDataJSON() as { state: Record<string, unknown> }).state)
        return reply({})
      }
      return reply({ state: account.state, seen: {}, updated_at: null })
    }
    if (path === '/users/me') {
      return route.fulfill({
        json: (
          sessionRoutes(0, VIEWER, { active_title: { color: '', ...activeTitle() } }).find(
            (entry) => entry.path === '/users/me'
          )!.reply as { json: unknown }
        ).json,
      })
    }
    if (path === `/v2/summary/user/${VIEWER.id}`) {
      return reply({ ...summary, profile: { ...summary.profile, active_title: activeTitle() } })
    }
    if (path === '/tournaments/celebration') {
      await account.celebrationReady
      return reply({ celebration: account.celebration ?? null }).catch(() => undefined)
    }
    return route.fallback()
  })
  return api
}

function prompt(page: Page): Locator {
  return page.locator('[data-modal-backdrop]').filter({ has: page.locator('[data-rush-title-prompt]') })
}

function celebration(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Congratulations to the champions' })
}

function support(page: Page): Locator {
  return page.locator('[data-modal-backdrop]').filter({ has: page.getByRole('heading', { name: 'Support UTBT' }) })
}

async function expectNoPrompt(page: Page, api: FakeApi) {
  await expect.poll(() => api.rushReads, OPENS).toBeGreaterThan(0)
  await page.waitForTimeout(STAYS_AWAY_MS)
  await expect(prompt(page)).toHaveCount(0)
}

async function askedOnThisDevice(page: Page): Promise<unknown> {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), ASKED_KEY)
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => console.error('BROWSER PAGE ERROR:', error.message))
})

test('a winner is asked once, and not again after a reload', async ({ page }) => {
  const api = await signIn(page, { held: [waiting(MONTHLY)] })
  await page.goto('/')

  const dialog = prompt(page)
  await expect(dialog).toBeVisible(OPENS)
  await expect(dialog.getByText(MONTHLY_NAME)).toHaveCSS('color', 'rgb(250, 204, 21)')
  await expect(dialog).toContainText('December 2027')
  await expect(dialog).toContainText('Rating 1,987')
  await expect(dialog).toContainText('Do you want to wear it')
  await expect(dialog).toContainText('Change Title')
  await expect(dialog).toContainText('passes on')

  await dialog.getByRole('button', { name: 'Not now' }).click()
  await expect(dialog).toHaveCount(0)
  expect(await askedOnThisDevice(page)).toEqual(['month:2027-12'])
  await expect.poll(() => api.account.state?.[ASKED_KEY]).toEqual(['month:2027-12'])
  expect(api.assigned).toEqual([])

  api.rushReads = 0
  await historyAtPageEntry(page)
  await page.reload()
  await expectNoPrompt(page, api)
})

test('an award answered on another device is not asked here', async ({ page }) => {
  const api = await signIn(page, { held: [waiting(MONTHLY)], state: { [ASKED_KEY]: ['month:2027-12'] } })
  await page.goto('/')
  await expectNoPrompt(page, api)
})

test('a title that is already worn is not asked about', async ({ page }) => {
  const api = await signIn(page, { held: [worn(MONTHLY)] })
  await page.goto('/')
  await expectNoPrompt(page, api)
  expect(await askedOnThisDevice(page)).toBeNull()
})

test('wearing the title shows it on the open profile without a reload', async ({ page }) => {
  const api = await signIn(page, { held: [waiting(MONTHLY)] })
  await page.goto(`/players/${VIEWER.id}`)
  await expect(prompt(page)).toBeVisible(OPENS)
  const main = page.getByRole('main')
  await expect(main.getByText(TITLE.name, { exact: true }).first()).toBeVisible()
  await page.evaluate(() => {
    ;(window as unknown as { sameDocument: boolean }).sameDocument = true
  })

  await prompt(page).getByRole('button', { name: 'Wear it' }).click()
  await expect(prompt(page)).toHaveCount(0)
  await expect(main.getByText(MONTHLY_NAME, { exact: true }).first()).toBeVisible()
  await expect(page.locator('#app-navigation').getByText(MONTHLY_NAME, { exact: true }).first()).toBeAttached()
  expect(api.assigned).toEqual([MONTHLY.title.id])
  expect(await askedOnThisDevice(page)).toEqual(['month:2027-12'])
  expect(await page.evaluate(() => (window as unknown as { sameDocument?: boolean }).sameDocument)).toBe(true)
})

test('a failed request keeps the dialog open with the error, and a second try can succeed', async ({ page }) => {
  const api = await signIn(page, { held: [waiting(MONTHLY)], failAssign: true })
  await page.goto('/')
  const wear = prompt(page).getByRole('button', { name: 'Wear it' })
  await wear.click(OPENS)
  await expect(prompt(page).getByRole('alert')).toHaveText('Your title was not changed. Try again.')
  await expect(wear).toBeEnabled()
  expect(await askedOnThisDevice(page)).toBeNull()

  api.account.failAssign = false
  await wear.click()
  await expect(prompt(page)).toHaveCount(0)
  expect(api.assigned).toEqual([MONTHLY.title.id, MONTHLY.title.id])
})

test('closing while the title is saved brings the dialog back when the request fails', async ({ page }) => {
  let release = () => {}
  const assignReady = new Promise<void>((resolve) => (release = resolve))
  const api = await signIn(page, { held: [waiting(MONTHLY)], failAssign: true, assignReady })
  await page.goto('/')
  await prompt(page).getByRole('button', { name: 'Wear it' }).click(OPENS)
  await expect(prompt(page).getByRole('button', { name: 'Not now' })).toBeDisabled()
  await expect.poll(() => api.assigned).toEqual([MONTHLY.title.id])
  await page.keyboard.press('Escape')
  await expect(prompt(page)).toHaveCount(0)
  expect(await askedOnThisDevice(page)).toBeNull()

  release()
  await expect(prompt(page).getByRole('alert')).toBeVisible(OPENS)
})

test('wearing the title keeps an open page that is not a profile as it is', async ({ page }) => {
  await signIn(page, { held: [waiting(MONTHLY)] })
  await page.goto('/players')
  await page.getByRole('button', { name: 'Skip', exact: true }).click(OPENS)
  await expect(prompt(page)).toBeVisible(OPENS)
  const openPage = await page.locator('main input').first().elementHandle()
  await prompt(page).getByRole('button', { name: 'Wear it' }).click()
  await expect(prompt(page)).toHaveCount(0)
  await expect(page.locator('#app-navigation').getByText(MONTHLY_NAME, { exact: true }).first()).toBeAttached()
  expect(await openPage!.evaluate((element) => element.isConnected)).toBe(true)
})

test('a tap beside the dialog is not an answer', async ({ page }) => {
  await signIn(page, { held: [waiting(MONTHLY)] })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect(prompt(page)).toBeVisible(OPENS)
  await prompt(page).click({ position: { x: 5, y: 5 } })
  await expect(prompt(page)).toBeVisible()
  expect(await askedOnThisDevice(page)).toBeNull()
})

test('a title put on elsewhere while the prompt waits is not asked about', async ({ page }) => {
  const api = await signIn(page, { held: [waiting(MONTHLY)] })
  await page.goto('/')
  await expect(page.locator('main')).toBeVisible(OPENS)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('open-patreon')))
  await expect(support(page)).toBeVisible()
  await expect.poll(() => api.rushReads, OPENS).toBeGreaterThan(0)

  api.account.held = [worn(MONTHLY)]
  api.rushReads = 0
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('refresh-user-profile')))
  await page.keyboard.press('Escape')
  await expect(support(page)).toHaveCount(0)
  await expectNoPrompt(page, api)
})

test('two awards share one dialog, and one answer covers both', async ({ page }) => {
  const api = await signIn(page, { held: [waiting(MONTHLY), waiting(YEARLY)] })
  await page.goto('/')
  const dialog = prompt(page)
  await expect(dialog.getByRole('heading', { name: 'You won 2 titles' })).toBeVisible(OPENS)
  const yearly = dialog.getByRole('radio', { name: YEARLY_NAME })
  const monthly = dialog.getByRole('radio', { name: MONTHLY_NAME })
  await expect(yearly).toBeChecked()

  await yearly.focus()
  await page.keyboard.press('ArrowDown')
  await expect(monthly).toBeChecked()
  await dialog.getByRole('button', { name: 'Wear it' }).click()
  await expect(dialog).toHaveCount(0)
  expect(api.assigned).toEqual([MONTHLY.title.id])
  expect(await askedOnThisDevice(page)).toEqual(['year:2027', 'month:2027-12'])
})

test('the prompt waits for an open dialog to close', async ({ page }) => {
  const api = await signIn(page, { held: [waiting(MONTHLY)] })
  await page.goto('/')
  await expect(page.locator('main')).toBeVisible(OPENS)
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('open-patreon')))
  await expect(support(page)).toBeVisible()
  await expectNoPrompt(page, api)

  await page.keyboard.press('Escape')
  await expect(support(page)).toHaveCount(0)
  await expect(prompt(page)).toBeVisible(OPENS)
})

test('the prompt comes after the champions celebration', async ({ page }) => {
  const api = await signIn(page, { held: [waiting(MONTHLY)], celebration: CELEBRATION })
  await page.goto('/')
  await expect(celebration(page)).toBeVisible(OPENS)
  await expectNoPrompt(page, api)

  await page.keyboard.press('Escape')
  await expect(celebration(page)).toHaveCount(0)
  await expect(prompt(page)).toBeVisible(OPENS)
})

test('the prompt steps aside for a celebration that arrives late, and comes back unanswered', async ({ page }) => {
  let release = () => {}
  const celebrationReady = new Promise<void>((resolve) => (release = resolve))
  await signIn(page, { held: [waiting(MONTHLY)], celebration: CELEBRATION, celebrationReady })
  await page.goto('/')
  await expect(prompt(page)).toBeVisible(OPENS)
  release()
  await expect(celebration(page)).toBeVisible(OPENS)
  await expect(prompt(page)).toHaveCount(0)
  expect(await askedOnThisDevice(page)).toBeNull()

  await page.keyboard.press('Escape')
  await expect(prompt(page)).toBeVisible(OPENS)
})

test('focus stays in the dialog, and Escape counts as not now', async ({ page }) => {
  await signIn(page, { held: [waiting(MONTHLY)] })
  await page.goto('/')
  const dialog = prompt(page)
  await expect(dialog.getByRole('button', { name: 'Close modal' })).toBeFocused(OPENS)
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.getByRole('button', { name: 'Wear it' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Close modal' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  expect(await askedOnThisDevice(page)).toEqual(['month:2027-12'])
})

test('on a phone the dialog is a full sheet with its buttons in view, and Back counts as not now', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await signIn(page, { held: [waiting(MONTHLY), waiting(YEARLY)] })
  await page.goto('/')
  const dialog = prompt(page)
  await expect(dialog).toBeVisible(OPENS)
  expect(await dialog.locator('> div').boundingBox()).toEqual({ x: 0, y: 0, width: 360, height: 780 })
  for (const name of ['Close modal', 'Not now', 'Wear it']) {
    await expect(dialog.getByRole('button', { name })).toBeInViewport({ ratio: 1 })
  }

  await page.goBack()
  await expect(dialog).toHaveCount(0)
  expect(await askedOnThisDevice(page)).toEqual(['year:2027', 'month:2027-12'])
})

test('an automated browser is never asked', async ({ page }) => {
  const api = await signIn(page, { held: [waiting(MONTHLY)], automated: true })
  await page.goto('/')
  await expect(page.locator('main')).toBeVisible(OPENS)
  await page.waitForTimeout(STAYS_AWAY_MS + 1500)
  await expect(prompt(page)).toHaveCount(0)
  expect(api.rushReads).toBe(0)
})

test('a broadcast page never asks', async ({ page }) => {
  const api = await signIn(page, { held: [waiting(MONTHLY)] })
  await page.goto(`/stream/test-cup/${VIEWER.id}/brb`)
  await expect(page.locator('#app > *').first()).toBeAttached(OPENS)
  await page.waitForTimeout(STAYS_AWAY_MS + 1500)
  await expect(prompt(page)).toHaveCount(0)
  expect(api.rushReads).toBe(0)
})
