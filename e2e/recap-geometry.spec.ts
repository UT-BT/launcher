import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { PaletteKey } from '../app/components/pages/recap/storyTypes'
import { STORY_PALETTES, paletteProperties } from '../app/components/pages/recap/visual/palettes'
import type { PlayerRecap } from '../app/utils/api'
import {
    COMMUNITY_RECAP_FIXTURES,
    PLAYER_RECAP_FIXTURES,
    communityRecapFixture,
    recapFixture,
    recapStatusFixture,
    type CommunityRecapFixtureName,
    type PlayerRecapFixtureName,
} from '../app/utils/fixtures/recapFixtures'
import { horizontalOverflow } from './layout'
import type { Person } from './mobile/fixtures/synthetic/people'
import { serveRecapApi } from './recapHarness'

const HARNESS = `/@fs/${path.resolve(__dirname, 'recapFrameHarness.html').replace(/\\/g, '/').replace(/^\/+/, '')}`
const PALETTE_EVENT = 'story-harness:palette'

const VIEWPORTS = [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
] as const

const PHONE_WIDTH = 390
const SHORT_LANDSCAPE_HEIGHT = 760
const TODAY = new Date('2026-12-20T12:00:00')
const LIVE = recapStatusFixture('status-live')
const ANONYMOUS = { ...LIVE, me: null }
const FIRST_LOAD = { timeout: 20_000 }
const MAX_SLIDES = 40
const PLAYER_STORIES = Object.keys(PLAYER_RECAP_FIXTURES) as PlayerRecapFixtureName[]
const COMMUNITY_STORIES = Object.keys(COMMUNITY_RECAP_FIXTURES) as CommunityRecapFixtureName[]

test.describe.configure({ mode: 'parallel' })

test.beforeEach(async ({ page }) => {
    page.on('pageerror', error => console.error('BROWSER PAGE ERROR:', error.message))
})

function ownerOf(recap: PlayerRecap): Person {
    return { id: recap.player.id, alias: recap.player.alias, flag: 'de' }
}

function activeFrameKey(page: Page): Promise<string | null> {
    return page.evaluate(() => {
        const frames = [...document.querySelectorAll('[data-slide-frame]')].filter(frame => !frame.closest('[data-story-layer="leaving"]'))
        return frames.length === 1 ? frames[0].getAttribute('data-slide-frame') : null
    })
}

async function settledSlide(page: Page, previous: string | null): Promise<string> {
    const next = () => activeFrameKey(page).then(key => (key !== null && key !== previous ? key : null))
    await expect.poll(next, FIRST_LOAD).not.toBeNull()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    return (await next()) as string
}

function overflowOf(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        const frame = [...document.querySelectorAll<HTMLElement>('[data-slide-frame]')].find(candidate => !candidate.closest('[data-story-layer="leaving"]'))
        if (!frame) return ['no slide frame']
        const problems: string[] = []
        const main = frame.querySelector<HTMLElement>('[data-slide-main]')
        if (!main) problems.push('no main block')
        else if (main.scrollHeight > main.clientHeight + 2) problems.push(`the main block scrolls: ${main.scrollHeight} > ${main.clientHeight}`)
        const shown = [...frame.children].filter(child => getComputedStyle(child).display !== 'none')
        const limit = frame.getBoundingClientRect().bottom - parseFloat(getComputedStyle(frame).paddingBottom)
        const last = shown.at(-1)
        if (last && last.getBoundingClientRect().bottom > limit + 1) {
            problems.push(`the last block ends at ${Math.round(last.getBoundingClientRect().bottom)}, past the padding at ${Math.round(limit)}`)
        }
        for (const node of frame.querySelectorAll('*')) {
            const box = node.getBoundingClientRect()
            if (box.width && box.right > window.innerWidth + 1) {
                problems.push(`${node.tagName.toLowerCase()}.${node.getAttribute('class') ?? ''} ends at ${Math.round(box.right)}, past ${window.innerWidth}`)
            }
        }
        return problems.slice(0, 6)
    })
}

async function pauseStory(page: Page) {
    await page.keyboard.press('p')
    const pause = page.locator('[data-story-pause]')
    if (await pause.count()) await expect(pause).toHaveAttribute('aria-label', 'Play')
}

async function stepForward(page: Page) {
    const next = page.getByRole('button', { name: 'Next', exact: true })
    if (await next.count()) await next.click()
    else await page.keyboard.press('ArrowRight')
}

async function expectEverySlideFits(page: Page, story: string, last: string) {
    const seen: string[] = []
    let previous: string | null = null
    while (seen.length < MAX_SLIDES) {
        const key = await settledSlide(page, previous)
        if (seen.length === 0) await pauseStory(page)
        expect(seen, `${story} shows ${key} once`).not.toContain(key)
        seen.push(key)
        expect.soft(await overflowOf(page), `${story}, slide ${key}`).toEqual([])
        expect.soft(await horizontalOverflow(page), `${story}, slide ${key} scrolls sideways`).toBeLessThanOrEqual(1)
        if (key === last) return
        previous = key
        await stepForward(page)
    }
    throw new Error(`${story} never reached ${last}`)
}

async function openHarness(page: Page, palette: PaletteKey = 'aurum') {
    await page.goto(`${HARNESS}?palette=${palette}`)
    await expect(page.locator('[data-slide-frame]')).toBeVisible(FIRST_LOAD)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

for (const viewport of VIEWPORTS) {
    test.describe(`slide geometry at ${viewport.width}×${viewport.height}`, () => {
        test.use({ viewport, contextOptions: { reducedMotion: 'reduce' } })

        test.beforeEach(async ({ page }, testInfo) => {
            test.skip(testInfo.project.name === 'mobile-chromium' && viewport.width !== PHONE_WIDTH, 'the touch project checks the phone size only')
            await page.clock.setFixedTime(TODAY)
        })

        for (const name of PLAYER_STORIES) {
            test(`every slide of the ${name} story, opened by its owner, stays inside the slide`, async ({ context, page }) => {
                const recap = recapFixture(name)
                await serveRecapApi(context, { status: LIVE, players: [recap], viewer: ownerOf(recap) })
                await page.goto(`/recap/${recap.year}/${recap.player.id}`)
                await expectEverySlideFits(page, name, 'summary')
            })
        }

        for (const name of COMMUNITY_STORIES) {
            test(`every slide of the ${name} story stays inside the slide`, async ({ context, page }) => {
                const recap = communityRecapFixture(name)
                await serveRecapApi(context, { status: ANONYMOUS, community: [recap] })
                await page.goto(`/recap/${recap.year}`)
                await expectEverySlideFits(page, name, 'community-summary')
            })
        }

        test('a slide that fills every row stays inside the slide', async ({ page }) => {
            const portrait = viewport.height > viewport.width
            const shortLandscape = !portrait && viewport.height <= SHORT_LANDSCAPE_HEIGHT
            await openHarness(page)

            expect(await overflowOf(page)).toEqual([])
            expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1)
            await expect(page.locator('[data-slide-label]')).toBeVisible()
            await expect(page.locator('.story-lede')).toBeVisible()
            await expect(page.locator('[data-harness-chart]')).toBeVisible()
            await expect(page.locator('.story-fact:visible')).toHaveCount(portrait ? 2 : 4)
            await expect(page.locator('.story-joke')).toBeVisible({ visible: !shortLandscape })
            await expect(page.locator('[data-harness-wide]')).toBeVisible({ visible: !portrait })
            const mainHeight = await page.locator('[data-harness-main]').evaluate(main => main.getBoundingClientRect().height)
            expect(mainHeight).toBeGreaterThan(viewport.height * 0.25)
        })
    })
}

test.describe('the story look on touch and desktop', () => {
    test('desktop blurs the nebula, touch drops the blur, and no glass card blurs its backdrop', async ({ page, isMobile }) => {
        await openHarness(page)
        const touch = await page.evaluate(() => window.matchMedia('(hover: none)').matches)
        expect(touch).toBe(isMobile)
        for (const card of await page.locator('.story-card').all()) await expect(card).toHaveCSS('backdrop-filter', 'none')
        await expect(page.locator('.story-blob').first()).toHaveCSS('filter', touch ? 'none' : 'blur(70px) saturate(1.35)')
    })
})

test.describe('the story look', () => {
    test.use({ viewport: { width: 1440, height: 900 } })
    test.skip(({ isMobile }) => isMobile, 'the desktop project checks the look')

    test('the backdrop is navy with drifting nebula blobs, a 64 px grid and a vignette', async ({ page }) => {
        await openHarness(page)
        const look = await page.evaluate(() => {
            const backdrop = document.querySelector('.story-backdrop') as HTMLElement
            const probe = document.createElement('div')
            probe.style.background = 'hsl(217 35% 3.9%)'
            document.body.append(probe)
            const navy = getComputedStyle(probe).backgroundColor
            probe.remove()
            return {
                navy,
                background: getComputedStyle(backdrop).backgroundColor,
                blobs: [...backdrop.querySelectorAll('.story-blob')].map(blob => {
                    const style = getComputedStyle(blob)
                    return { name: style.animationName, iterations: style.animationIterationCount, state: style.animationPlayState, image: style.backgroundImage.startsWith('radial-gradient') }
                }),
                grid: getComputedStyle(backdrop.querySelector('.story-grid') as HTMLElement).backgroundSize,
                vignette: getComputedStyle(backdrop.querySelector('.story-vignette') as HTMLElement).boxShadow,
            }
        })
        expect(look.background).toBe(look.navy)
        expect(look.blobs).toEqual([
            { name: 'story-drift-1', iterations: 'infinite', state: 'running', image: true },
            { name: 'story-drift-2', iterations: 'infinite', state: 'running', image: true },
            { name: 'story-drift-1', iterations: 'infinite', state: 'running', image: true },
        ])
        expect(look.grid).toBe('64px 64px, 64px 64px')
        expect(look.vignette).toContain('inset')
    })

    test('the drifting blobs pause while the window is hidden', async ({ page }) => {
        await openHarness(page)
        const setHidden = (hidden: boolean) => page.evaluate(value => {
            Object.defineProperty(document, 'hidden', { configurable: true, get: () => value })
            document.dispatchEvent(new Event('visibilitychange'))
        }, hidden)
        const blobs = page.locator('.story-blob')
        await setHidden(true)
        for (const blob of await blobs.all()) await expect(blob).toHaveCSS('animation-play-state', 'paused')
        await setHidden(false)
        for (const blob of await blobs.all()) await expect(blob).toHaveCSS('animation-play-state', 'running')
    })

    test('every palette reaches the overlay through a 1.4 s crossfade and leaves the app theme alone', async ({ page }) => {
        await openHarness(page, 'aurum')
        const read = () => page.evaluate(() => {
            const overlay = document.querySelector('[data-recap-story]') as HTMLElement
            const style = getComputedStyle(overlay)
            const root = getComputedStyle(document.documentElement)
            return {
                overlay: ['--story-accent', '--story-glow', '--story-nebula-1', '--story-nebula-2', '--story-nebula-3'].map(name => style.getPropertyValue(name)),
                rootStory: root.getPropertyValue('--story-accent'),
                rootAccent: root.getPropertyValue('--accent-300'),
            }
        })
        const canonical = (key: PaletteKey) => page.evaluate(properties => {
            const probe = document.createElement('div')
            for (const [name, value] of Object.entries(properties)) probe.style.setProperty(name, value)
            document.body.append(probe)
            const style = getComputedStyle(probe)
            const values = Object.keys(properties).map(name => style.getPropertyValue(name))
            probe.remove()
            return values
        }, paletteProperties(key))
        const finishTransitions = () => page.evaluate(() => {
            for (const animation of (document.querySelector('[data-recap-story]') as HTMLElement).getAnimations()) animation.finish()
        })
        const choose = (key: PaletteKey) => page.evaluate(([event, detail]) => window.dispatchEvent(new CustomEvent(event, { detail })), [PALETTE_EVENT, key])

        await finishTransitions()
        const start = await read()
        expect(start.overlay).toEqual(await canonical('aurum'))
        expect(start.rootStory).toBe((await canonical('classic'))[0])

        await choose('night')
        const transitions = () => page.evaluate(() => (document.querySelector('[data-recap-story]') as HTMLElement).getAnimations()
            .map(animation => ({ property: (animation as CSSTransition).transitionProperty, duration: animation.effect?.getTiming().duration }))
            .sort((a, b) => a.property.localeCompare(b.property)))
        await expect.poll(transitions).toEqual(Object.keys(paletteProperties('night')).sort().map(property => ({ property, duration: 1400 })))
        await expect.poll(async () => (await read()).overlay[0]).not.toBe(start.overlay[0])
        expect((await read()).overlay[0]).not.toBe((await canonical('night'))[0])

        for (const key of Object.keys(STORY_PALETTES) as PaletteKey[]) {
            await choose(key)
            const expected = await canonical(key)
            await expect.poll(async () => {
                await finishTransitions()
                return (await read()).overlay
            }, { message: key }).toEqual(expected)
        }
        const end = await read()
        expect(end.rootStory).toBe(start.rootStory)
        expect(end.rootAccent).toBe(start.rootAccent)
    })

    test('the rows rise in with Barlow display type, and reduced motion turns every entrance into a fade', async ({ page }) => {
        await openHarness(page)
        const label = page.locator('[data-slide-label]')
        const tile = page.locator('.story-fact').first()
        const lede = page.locator('.story-lede')
        const display = page.locator('.story-display')
        await expect(label).toHaveCSS('animation-name', 'story-rise')
        await expect(tile).toHaveCSS('animation-name', 'story-rise')
        await expect(lede).toHaveCSS('font-family', /Barlow Condensed/)
        await expect(lede).toHaveCSS('font-style', 'italic')
        await expect(lede).toHaveCSS('font-weight', '800')
        await expect(display).toHaveCSS('font-weight', '900')
        await expect(display).toHaveCSS('font-style', 'italic')
        await expect(display).toHaveCSS('background-clip', 'text, text')
        await expect(display).toHaveCSS('animation-name', 'story-shine')
        await expect(tile.locator('.story-fact-value')).toHaveCSS('font-family', /mono/i)
        expect(await page.evaluate(() => document.fonts.check('italic 900 1em "Barlow Condensed"') && document.fonts.check('italic 800 1em "Barlow Condensed"'))).toBe(true)

        const colours = await page.evaluate(() => {
            const sample = (value: string) => {
                const probe = document.createElement('span')
                probe.style.color = value
                document.body.append(probe)
                const colour = getComputedStyle(probe).color
                probe.remove()
                return colour
            }
            const mark = (kind: string) => getComputedStyle(document.querySelector(`[data-mark="${kind}"]`) as HTMLElement).color
            const overlay = getComputedStyle(document.querySelector('[data-recap-story]') as HTMLElement)
            return {
                marks: [mark('playtime'), mark('caps'), mark('records'), mark('accent')],
                expected: [sample('var(--color-amber-300)'), sample('var(--color-blue-300)'), sample('var(--color-yellow-300)'), sample(overlay.getPropertyValue('--story-accent'))],
                bar: getComputedStyle(document.querySelector('[data-slide-label] .story-section') as HTMLElement, '::before').backgroundColor,
            }
        })
        expect(colours.marks).toEqual(colours.expected)
        expect(colours.bar).toBe(colours.expected[3])

        await page.emulateMedia({ reducedMotion: 'reduce' })
        await openHarness(page)
        for (const row of [label, lede, tile, page.locator('.story-joke')]) await expect(row).toHaveCSS('animation-name', 'story-fade')
        const killed = await page.evaluate(() => ['.story-display', '.harness-bar'].map(selector => parseFloat(getComputedStyle(document.querySelector(selector) as Element).animationDuration)))
        expect(killed.every(seconds => seconds < 0.001)).toBe(true)
    })

    test('the story keeps its navy look in the Light theme without changing the app theme', async ({ context, page }) => {
        const recap = recapFixture('full')
        await page.addInitScript(() => localStorage.setItem('utbt:theme:v1', JSON.stringify({ id: 'light' })))
        await serveRecapApi(context, { status: ANONYMOUS, players: [recap] })
        await page.goto(`/recap/${recap.year}/${recap.player.id}`)
        await settledSlide(page, null)
        const look = await page.evaluate(() => {
            const overlay = getComputedStyle(document.querySelector('[data-recap-story]') as HTMLElement)
            const root = getComputedStyle(document.documentElement)
            return {
                theme: document.documentElement.getAttribute('data-theme'),
                hairline: [overlay.getPropertyValue('--color-hairline'), root.getPropertyValue('--color-hairline')],
                foreground: [overlay.getPropertyValue('--color-foreground'), root.getPropertyValue('--color-foreground')],
                amber: [overlay.getPropertyValue('--color-amber-300'), root.getPropertyValue('--color-amber-300')],
                label: getComputedStyle(document.querySelector('[data-slide-label]') as HTMLElement).color,
            }
        })
        expect(look.theme).toBe('light')
        expect(look.hairline[0]).toBe('rgb(255 255 255)')
        expect(look.hairline[1]).not.toBe(look.hairline[0])
        expect(look.foreground[1]).not.toBe(look.foreground[0])
        expect(look.amber).toEqual(['oklch(87.9% 0.169 91.605)', 'oklch(0.473 0.137 46.201)'])
        expect(look.label).toBe('rgb(248, 250, 252)')
    })
})
