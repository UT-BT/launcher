import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { recapFixture, recapStatusFixture } from '../app/utils/fixtures/recapFixtures'
import { serveRecapApi, type RecapApiSetup } from './recapHarness'
import type { StoryHarnessLog } from './storyPlayerHarness'

const HARNESS = `/@fs/${path.resolve(__dirname, 'storyPlayerHarness.html').replace(/\\/g, '/').replace(/^\/+/, '')}`
const KEYS = ['intro', 'opening', 'time', 'clock', 'summary']
const START = new Date('2027-01-15T12:00:00')
const FIRST_LOAD = { timeout: 20_000 }

const OWN = recapFixture('full')

const SIGNED_IN: RecapApiSetup = {
    status: recapStatusFixture('status-live'),
    players: [OWN],
    viewer: { id: OWN.player.id, alias: OWN.player.alias, flag: 'de' },
}

type Point = { x: number; y: number }

test.describe.configure({ timeout: 60_000 })

test.beforeEach(async ({ page }) => {
    page.on('pageerror', error => console.error('BROWSER PAGE ERROR:', error.message))
})

function story(page: Page) {
    return page.locator('[data-recap-story]')
}

function stage(page: Page) {
    return story(page).locator('[data-story-slide]')
}

function bars(page: Page) {
    return story(page).locator('[data-story-bar]')
}

function pauseButton(page: Page) {
    return story(page).locator('[data-story-pause]')
}

async function expectSlide(page: Page, key: string) {
    await expect(stage(page)).toHaveAttribute('data-story-slide', key)
}

async function harnessLog(page: Page): Promise<StoryHarnessLog> {
    return page.evaluate(() => window.storyHarness)
}

async function openHarness(page: Page, query = '') {
    await page.clock.install({ time: START })
    await page.goto(`${HARNESS}${query}`)
    await expectSlide(page, 'intro')
    await page.clock.pauseAt(new Date(START.getTime() + 60_000))
}

async function stagePoint(page: Page, xFraction: number, yFraction = 0.25): Promise<Point> {
    const box = await stage(page).boundingBox()
    if (!box) throw new Error('the story stage is not visible')
    return { x: box.x + box.width * xFraction, y: box.y + box.height * yFraction }
}

async function tapAt(page: Page, xFraction: number, touch: boolean) {
    const point = await stagePoint(page, xFraction)
    if (touch) await page.touchscreen.tap(point.x, point.y)
    else await page.mouse.click(point.x, point.y)
}

async function touchDrag(page: Page, from: Point, to: Point, holdMs = 0) {
    const session = await page.context().newCDPSession(page)
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] })
    if (holdMs > 0) await page.clock.runFor(holdMs)
    for (let step = 1; step <= 6; step++) {
        const point = { x: from.x + ((to.x - from.x) * step) / 6, y: from.y + ((to.y - from.y) * step) / 6, id: 1 }
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await session.detach()
}

async function hold(page: Page, ms: number, touch: boolean, during: () => Promise<void>) {
    const point = await stagePoint(page, 0.8)
    if (touch) {
        const session = await page.context().newCDPSession(page)
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] })
        await page.clock.runFor(ms)
        await during()
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await session.detach()
        return
    }
    await page.mouse.move(point.x, point.y)
    await page.mouse.down()
    await page.clock.runFor(ms)
    await during()
    await page.mouse.up()
}

async function fill(page: Page, index: number): Promise<number> {
    return Number(await bars(page).nth(index).getAttribute('data-fill'))
}

test.describe('the story player', () => {
    test('shows one progress bar per slide: done, filling and empty', async ({ page }) => {
        await openHarness(page)
        await expect(bars(page)).toHaveCount(KEYS.length)
        await expect(bars(page).first()).toHaveAttribute('data-story-bar', 'current')
        await expect(bars(page).nth(1)).toHaveAttribute('data-story-bar', 'todo')

        await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'opening')
        await page.clock.runFor(2_000)
        await expect(bars(page).first()).toHaveAttribute('data-story-bar', 'done')
        await expect(bars(page).first()).toHaveAttribute('data-fill', '100')
        await expect(bars(page).nth(1)).toHaveAttribute('data-story-bar', 'current')
        expect(await fill(page, 1)).toBeGreaterThanOrEqual(45)
        expect(await fill(page, 1)).toBeLessThanOrEqual(55)
        await expect(bars(page).nth(2)).toHaveAttribute('data-fill', '0')
        await expect(story(page).getByRole('progressbar', { name: 'Story progress' })).toHaveAttribute('aria-valuenow', '2')
    })

    test('auto-advances timed slides, never the intro or the summary, and stops on the summary', async ({ page }) => {
        await openHarness(page)
        await page.clock.runFor(30_000)
        await expectSlide(page, 'intro')

        await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'opening')
        await page.clock.runFor(4_100)
        await expectSlide(page, 'time')
        await page.clock.runFor(6_100)
        await expectSlide(page, 'clock')
        await page.clock.runFor(4_100)
        await expectSlide(page, 'summary')
        await page.clock.runFor(60_000)
        await expectSlide(page, 'summary')
        await expect(story(page)).toBeVisible()
        await expect(bars(page).last()).toHaveAttribute('data-fill', '100')
        expect((await harnessLog(page)).closed).toBe(0)
    })

    test('Space and the right arrow go next, the left arrow goes back, and back on the first slide stays', async ({ page }) => {
        await openHarness(page)
        await page.keyboard.press('ArrowLeft')
        await expectSlide(page, 'intro')
        await page.keyboard.press('Space')
        await expectSlide(page, 'opening')
        await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'time')
        await page.keyboard.press('ArrowLeft')
        await expectSlide(page, 'opening')
    })

    test('Space goes next even when a button has focus', async ({ page }) => {
        await openHarness(page)
        await pauseButton(page).focus()
        await page.keyboard.press('Space')
        await expectSlide(page, 'opening')
        await expect(pauseButton(page)).toHaveAccessibleName('Pause')
    })

    test('Space presses a focused button on a slide instead of moving the story', async ({ page }) => {
        await openHarness(page)
        for (let step = 0; step < 4; step++) await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'summary')
        await story(page).getByRole('button', { name: 'Harness action' }).focus()
        await page.keyboard.press('Space')
        expect((await harnessLog(page)).actions).toBe(1)
        await expectSlide(page, 'summary')
    })

    test('a hold released off the stage lets the story play on', async ({ page, isMobile }) => {
        test.skip(isMobile, 'a mouse can leave the stage while pressed; a touch is captured by the browser')
        await openHarness(page)
        await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'opening')
        const start = await stagePoint(page, 0.8)
        await page.mouse.move(start.x, start.y)
        await page.mouse.down()
        await page.clock.runFor(1_000)
        const pause = await pauseButton(page).boundingBox()
        if (!pause) throw new Error('the pause button is not visible')
        await page.mouse.move(pause.x + pause.width / 2, pause.y + pause.height / 2, { steps: 4 })
        await page.mouse.up()
        await expectSlide(page, 'opening')
        await expect(pauseButton(page)).toHaveAccessibleName('Pause')
        await page.clock.runFor(4_500)
        await expectSlide(page, 'time')
    })

    test('the right and middle thirds go next and the left third goes back', async ({ page, isMobile }) => {
        await openHarness(page)
        await tapAt(page, 0.9, isMobile)
        await expectSlide(page, 'opening')
        await tapAt(page, 0.5, isMobile)
        await expectSlide(page, 'time')
        await tapAt(page, 0.1, isMobile)
        await expectSlide(page, 'opening')
    })

    test('a hold pauses while held and its release does not advance', async ({ page, isMobile }) => {
        await openHarness(page)
        await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'opening')
        await page.clock.runFor(1_000)
        const before = await fill(page, 1)

        await hold(page, 5_000, isMobile, async () => {
            await expectSlide(page, 'opening')
            expect(await fill(page, 1)).toBeLessThanOrEqual(before + 10)
        })
        await expectSlide(page, 'opening')
        expect(await fill(page, 1)).toBeLessThanOrEqual(before + 10)

        await page.clock.runFor(3_500)
        await expectSlide(page, 'time')
    })

    test('the pause button and P pause and resume, and the label flips', async ({ page }) => {
        await openHarness(page)
        await page.keyboard.press('ArrowRight')
        await expect(pauseButton(page)).toHaveAccessibleName('Pause')

        await pauseButton(page).click()
        await expect(pauseButton(page)).toHaveAccessibleName('Play')
        await page.clock.runFor(10_000)
        await expectSlide(page, 'opening')

        await page.keyboard.press('p')
        await expect(pauseButton(page)).toHaveAccessibleName('Pause')
        await page.clock.runFor(4_100)
        await expectSlide(page, 'time')

        await page.keyboard.press('P')
        await expect(pauseButton(page)).toHaveAccessibleName('Play')
        await page.clock.runFor(10_000)
        await expectSlide(page, 'time')
        await pauseButton(page).click()
        await page.clock.runFor(6_100)
        await expectSlide(page, 'clock')
    })

    test('pauses while the window is hidden and resumes on return', async ({ page }) => {
        await openHarness(page)
        await page.keyboard.press('ArrowRight')
        const setHidden = (hidden: boolean) => page.evaluate(value => {
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => value })
            document.dispatchEvent(new Event('visibilitychange'))
        }, hidden)

        await setHidden(true)
        await page.clock.runFor(10_000)
        await expectSlide(page, 'opening')

        await setHidden(false)
        await page.clock.runFor(4_100)
        await expectSlide(page, 'time')
    })

    test('Esc closes', async ({ page }) => {
        await openHarness(page)
        await page.keyboard.press('Escape')
        await expect.poll(async () => (await harnessLog(page)).closed).toBe(1)
    })

    test('a button on a slide gets its click without the tap moving the story too', async ({ page }) => {
        await openHarness(page)
        await story(page).getByRole('button', { name: 'Unwrap' }).click()
        await expectSlide(page, 'opening')
        await page.clock.runFor(1_000)
        await expectSlide(page, 'opening')
    })

    test('slides enter from the side the story moves towards, animating only transform and opacity', async ({ page }) => {
        await page.goto(HARNESS)
        await expectSlide(page, 'intro')
        await page.evaluate(() => {
            const seen: string[] = []
            Object.assign(window, { enteredStyles: seen })
            new MutationObserver(records => {
                for (const record of records) {
                    for (const node of record.addedNodes) {
                        if (node instanceof HTMLElement && node.dataset.storyLayer) seen.push(node.getAttribute('style') ?? '')
                    }
                }
            }).observe(document.querySelector('[data-story-slide]') as Node, { childList: true })
        })
        const entered = () => page.evaluate(() => (window as unknown as { enteredStyles: string[] }).enteredStyles)
        const current = story(page).locator('[data-story-layer="current"]')
        const leaving = story(page).locator('[data-story-layer="leaving"]')
        const settled = async () => {
            await expect(leaving).toHaveCount(0)
            await expect(current).toHaveAttribute('style', /opacity: 1/)
            const style = await current.getAttribute('style') ?? ''
            expect(style.replace(/opacity: 1;|transform: none;/g, '').trim()).toBe('')
        }

        await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'opening')
        await settled()
        await page.keyboard.press('ArrowLeft')
        await expectSlide(page, 'intro')
        await settled()

        const [forward, backward] = await entered()
        expect(forward).toMatch(/opacity: 0/)
        expect(forward).toMatch(/translateY\(12px\)/)
        expect(backward).toMatch(/translateY\(-12px\)/)
        for (const style of [forward, backward]) expect(style.replace(/(opacity|transform):[^;]*;/g, '').trim()).toBe('')
    })

    test('reduced motion fades without moving and still auto-advances', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await openHarness(page, '?reduced=1')
        await page.keyboard.press('ArrowRight')
        const entering = story(page).locator('[data-story-layer="current"]')
        await expect(entering).toHaveAttribute('style', /opacity: 0/)
        expect(await entering.getAttribute('style')).not.toMatch(/transform/)
        await page.clock.runFor(4_100)
        await expectSlide(page, 'time')
        await expect(pauseButton(page)).toBeVisible()
    })

    test('reports each slide shown and finishes once on the summary', async ({ page }) => {
        await openHarness(page)
        for (let step = 0; step < 4; step++) await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'summary')
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'summary')
        const log = await harnessLog(page)
        expect(log.shown).toEqual([...KEYS, 'clock', 'summary'])
        expect(log.finished).toBe(1)
    })

    test('a swipe down closes on a phone', async ({ page, isMobile }) => {
        test.skip(!isMobile, 'the swipe is a touch gesture')
        await openHarness(page)
        const from = await stagePoint(page, 0.5)
        await touchDrag(page, from, { x: from.x, y: from.y + 200 })
        await expect.poll(async () => (await harnessLog(page)).closed).toBe(1)
        await expectSlide(page, 'intro')
    })
})

test.describe('the story page controls', () => {
    async function openOwnStory(page: Page) {
        await page.clock.install({ time: START })
        await page.goto('/recap/2026')
        await expect(stage(page)).toBeVisible(FIRST_LOAD)
    }

    test('keys move through the story and stop on the summary', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await openOwnStory(page)
        await page.keyboard.press('p')
        await expect(pauseButton(page)).toHaveAccessibleName('Play')
        const count = await bars(page).count()
        expect(count).toBeGreaterThan(0)
        for (let step = 0; step < count; step++) await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'summary')
        await expect(bars(page).last()).toHaveAttribute('data-story-bar', 'current')
        await page.keyboard.press('Space')
        await expectSlide(page, 'summary')
        await expect(stage(page)).toHaveAttribute('data-story-index', String(count - 1))
        await page.keyboard.press('ArrowLeft')
        await expect(stage(page)).toHaveAttribute('data-story-index', String(Math.max(0, count - 2)))
    })

    test('the pause button flips between pause and play', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await openOwnStory(page)
        await expect(pauseButton(page)).toHaveAccessibleName('Pause')
        await pauseButton(page).click()
        await expect(pauseButton(page)).toHaveAccessibleName('Play')
        await page.keyboard.press('P')
        await expect(pauseButton(page)).toHaveAccessibleName('Pause')
    })

    test('Esc closes the story', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await openOwnStory(page)
        await page.keyboard.press('Escape')
        await expect(story(page)).toHaveCount(0)
        await expect(page).toHaveURL(/\/$/)
    })

    test('a swipe down closes the story on a phone', async ({ context, page, isMobile }) => {
        test.skip(!isMobile, 'the swipe is a touch gesture')
        await serveRecapApi(context, SIGNED_IN)
        await openOwnStory(page)
        const from = await stagePoint(page, 0.5)
        await touchDrag(page, from, { x: from.x, y: from.y + 200 })
        await expect(story(page)).toHaveCount(0)
    })
})

test.describe('the December intro', () => {
    const DECEMBER = new Date('2026-12-20T12:00:00')

    async function openInDecember(page: Page) {
        await page.clock.install({ time: DECEMBER })
        await page.goto('/recap/2026')
        await expect(stage(page)).toHaveAttribute('data-story-slide', 'intro', FIRST_LOAD)
        await page.clock.pauseAt(new Date(DECEMBER.getTime() + 60_000))
    }

    function gift(page: Page) {
        return story(page).getByRole('button', { name: 'Unwrap' })
    }

    test('waits on the gift box, unwraps into the year and moves on to the story', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await openInDecember(page)
        await page.clock.runFor(20_000)
        await expectSlide(page, 'intro')
        await expect(bars(page).first()).toHaveAttribute('data-story-bar', 'current')
        await expect(story(page).getByText(OWN.player.alias)).toBeVisible()
        await gift(page).click()
        await expect(story(page).getByText('Your Year on UTBT', { exact: true })).toBeVisible()
        await expect(story(page).locator('.recap-gift')).toBeAttached()
        await expect(story(page).locator('.recap-intro-year .story-display')).toHaveText('2026')
        await expectSlide(page, 'intro')
        await page.clock.runFor(3_100)
        await expectSlide(page, 'opening')
    })

    test('a second press after the unwrap goes straight on', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await openInDecember(page)
        await gift(page).click()
        await story(page).getByRole('button', { name: 'Your 2026 on UTBT' }).click()
        await expectSlide(page, 'opening')
    })

    test('the arrow key skips the unwrap, and the unwrap never fires late', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await openInDecember(page)
        await gift(page).click()
        await page.keyboard.press('ArrowRight')
        await expectSlide(page, 'opening')
        await page.clock.runFor(5_000)
        await expectSlide(page, 'opening')
    })

    test.describe('under reduced motion', () => {
        test.use({ contextOptions: { reducedMotion: 'reduce' } })

        test('the unwrap is a quick fade', async ({ context, page }) => {
            await serveRecapApi(context, SIGNED_IN)
            await openInDecember(page)
            await gift(page).click()
            await expect(story(page).locator('.recap-intro-year')).toHaveCSS('animation-name', 'story-fade')
            await expect(story(page).locator('.recap-intro-stack')).toHaveCSS('opacity', '0')
            await page.clock.runFor(1_300)
            await expectSlide(page, 'opening')
        })
    })

    test('outside December the story opens on the first chapter', async ({ context, page }) => {
        await serveRecapApi(context, SIGNED_IN)
        await page.clock.install({ time: START })
        await page.goto('/recap/2026')
        await expect(stage(page)).toHaveAttribute('data-story-slide', 'opening', FIRST_LOAD)
        await expect(gift(page)).toHaveCount(0)
    })
})
