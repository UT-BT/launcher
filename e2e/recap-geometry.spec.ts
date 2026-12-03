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
const VARIANT_EVENT = 'story-harness:variant'
const SQUARE = { width: 1200, height: 1200 } as const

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

async function openHarness(page: Page, palette: PaletteKey = 'aurum', extra = '') {
    await page.goto(`${HARNESS}?palette=${palette}${extra}`)
    await expect(page.locator('[data-slide-frame]')).toBeVisible(FIRST_LOAD)
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
}

function finishTransitions(page: Page) {
    return page.evaluate(() => {
        for (const animation of (document.querySelector('[data-recap-story]') as HTMLElement).getAnimations()) animation.finish()
    })
}

function contentBelowTheFacts(page: Page): Promise<string[]> {
    return page.evaluate(() => {
        const frame = [...document.querySelectorAll<HTMLElement>('[data-slide-frame]')].find(candidate => !candidate.closest('[data-story-layer="leaving"]'))
        if (!frame) return ['no slide frame']
        const floor = [frame.querySelector<HTMLElement>('[data-slide-tiles]'), frame.querySelector<HTMLElement>('.story-joke')]
            .filter((block): block is HTMLElement => !!block && getComputedStyle(block).display !== 'none')
            .map(block => block.getBoundingClientRect().top)
        const limit = floor.length ? Math.min(...floor) : frame.getBoundingClientRect().bottom
        const problems: string[] = []
        for (const node of frame.querySelectorAll<HTMLElement>('[data-slide-main] *')) {
            const box = node.getBoundingClientRect()
            if (box.width > 1 && box.height > 1 && box.top < limit && box.bottom > limit + 1) {
                problems.push(`${node.tagName.toLowerCase()}.${node.getAttribute('class') ?? ''} reaches ${Math.round(box.bottom)}, past the facts at ${Math.round(limit)}`)
            }
        }
        return problems.slice(0, 4)
    })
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
    test('no card blurs its backdrop and the backdrop shapes are crisp on touch and desktop', async ({ page, isMobile }) => {
        await openHarness(page)
        const touch = await page.evaluate(() => window.matchMedia('(hover: none)').matches)
        expect(touch).toBe(isMobile)
        for (const card of await page.locator('.story-card').all()) await expect(card).toHaveCSS('backdrop-filter', 'none')
        for (const blob of await page.locator('.story-blob').all()) await expect(blob).toHaveCSS('filter', 'none')
    })
})

test.describe('the story look', () => {
    test.use({ viewport: { width: 1440, height: 900 } })
    test.skip(({ isMobile }) => isMobile, 'the desktop project checks the look')

    test('the backdrop is the palette gradient with three gliding shapes, grain and a vignette', async ({ page }) => {
        await openHarness(page, 'aurum')
        await finishTransitions(page)
        const look = await page.evaluate(() => {
            const backdrop = document.querySelector('.story-backdrop') as HTMLElement
            const overlay = getComputedStyle(document.querySelector('[data-recap-story]') as HTMLElement)
            const sample = (value: string) => {
                const probe = document.createElement('span')
                probe.style.color = value
                document.body.append(probe)
                const colour = getComputedStyle(probe).color
                probe.remove()
                return colour
            }
            const style = getComputedStyle(backdrop)
            const grid = getComputedStyle(backdrop.querySelector('.story-grid') as HTMLElement)
            return {
                variant: backdrop.getAttribute('data-variant'),
                image: style.backgroundImage,
                bases: [sample(overlay.getPropertyValue('--story-base-1')), sample(overlay.getPropertyValue('--story-base-2'))],
                shape: sample(overlay.getPropertyValue('--story-shape-1')),
                blobs: [...backdrop.querySelectorAll('.story-blob')].map(blob => {
                    const blobStyle = getComputedStyle(blob)
                    return { animation: blobStyle.animationName, transition: blobStyle.transitionProperty, duration: blobStyle.transitionDuration }
                }),
                circle: getComputedStyle(backdrop.querySelector('.story-blob-1') as HTMLElement).backgroundColor,
                grain: grid.backgroundImage.startsWith('url("data:image/svg+xml'),
                blend: grid.mixBlendMode,
                vignette: getComputedStyle(backdrop.querySelector('.story-vignette') as HTMLElement).boxShadow,
            }
        })
        expect(look.variant).toBe('0')
        expect(look.image).toContain('linear-gradient')
        for (const base of look.bases) expect(look.image).toContain(base)
        expect(look.circle).toBe(look.shape)
        expect(look.blobs).toEqual([
            { animation: 'none', transition: 'transform', duration: '1.6s' },
            { animation: 'none', transition: 'transform', duration: '1.6s' },
            { animation: 'none', transition: 'transform', duration: '1.6s' },
        ])
        expect(look.grain).toBe(true)
        expect(look.blend).toBe('overlay')
        expect(look.vignette).toContain('inset')
    })

    test('the shapes glide to another layout when the slide changes', async ({ page }) => {
        await openHarness(page)
        const transforms = () => page.evaluate(() => [...document.querySelectorAll('.story-blob')].map(blob => getComputedStyle(blob).transform))
        const firstLayout = await transforms()
        for (const variant of [1, 2, 3]) {
            await page.evaluate(([event, detail]) => window.dispatchEvent(new CustomEvent(event as string, { detail })), [VARIANT_EVENT, variant])
            await expect(page.locator('.story-backdrop')).toHaveAttribute('data-variant', String(variant))
            await page.evaluate(() => { for (const blob of document.querySelectorAll('.story-blob')) for (const animation of blob.getAnimations()) animation.finish() })
            expect(await transforms(), `layout ${variant}`).not.toEqual(firstLayout)
        }
        await page.evaluate(([event, detail]) => window.dispatchEvent(new CustomEvent(event as string, { detail })), [VARIANT_EVENT, 4])
        await expect(page.locator('.story-backdrop')).toHaveAttribute('data-variant', '0')
    })

    test('every palette reaches the overlay through a 1.4 s crossfade and leaves the app theme alone', async ({ page }) => {
        await openHarness(page, 'aurum')
        const story = (key: PaletteKey) => Object.keys(paletteProperties(key)).filter(name => name.startsWith('--story-')).sort()
        const read = (names: string[]) => page.evaluate(properties => {
            const overlay = document.querySelector('[data-recap-story]') as HTMLElement
            const style = getComputedStyle(overlay)
            const root = getComputedStyle(document.documentElement)
            return {
                overlay: properties.map(name => style.getPropertyValue(name)),
                hairline: style.getPropertyValue('--hairline-rgb').trim(),
                rootStory: root.getPropertyValue('--story-accent'),
                rootAccent: root.getPropertyValue('--accent-300'),
            }
        }, names)
        const canonical = (key: PaletteKey, names: string[]) => page.evaluate(([properties, wanted]) => {
            const probe = document.createElement('div')
            for (const [name, value] of Object.entries(properties)) probe.style.setProperty(name, value)
            document.body.append(probe)
            const style = getComputedStyle(probe)
            const values = wanted.map(name => style.getPropertyValue(name))
            probe.remove()
            return values
        }, [paletteProperties(key), names] as const)
        const choose = (key: PaletteKey) => page.evaluate(([event, detail]) => window.dispatchEvent(new CustomEvent(event, { detail })), [PALETTE_EVENT, key])
        const names = story('aurum')

        await finishTransitions(page)
        const start = await read(names)
        expect(start.overlay).toEqual(await canonical('aurum', names))
        expect(start.hairline).toBe(paletteProperties('aurum')['--hairline-rgb'])
        expect(start.rootStory).toBe((await canonical('classic', ['--story-accent']))[0])

        await choose('night')
        const transitions = () => page.evaluate(() => (document.querySelector('[data-recap-story]') as HTMLElement).getAnimations()
            .map(animation => ({ property: (animation as CSSTransition).transitionProperty, duration: animation.effect?.getTiming().duration }))
            .sort((a, b) => a.property.localeCompare(b.property)))
        await expect.poll(transitions).toEqual(story('night').map(property => ({ property, duration: 1400 })))
        await expect.poll(async () => (await read(names)).overlay[0]).not.toBe(start.overlay[0])
        expect((await read(names)).overlay[0]).not.toBe((await canonical('night', names))[0])
        expect((await read(names)).hairline).toBe(paletteProperties('night')['--hairline-rgb'])

        for (const key of Object.keys(STORY_PALETTES) as PaletteKey[]) {
            await choose(key)
            const expected = await canonical(key, names)
            await expect.poll(async () => {
                await finishTransitions(page)
                return (await read(names)).overlay
            }, { message: key }).toEqual(expected)
            expect((await read(names)).hairline, key).toBe(paletteProperties(key)['--hairline-rgb'])
        }
        const end = await read(names)
        expect(end.rootStory).toBe(start.rootStory)
        expect(end.rootAccent).toBe(start.rootAccent)
    })

    test('the headline opens alone, then the rows rise; numbers are solid Barlow and text follows the slide ink', async ({ page }) => {
        await openHarness(page)
        const frame = page.locator('[data-slide-frame]')
        const label = page.locator('[data-slide-label]')
        const tile = page.locator('.story-fact').first()
        const lede = page.locator('.story-lede')
        const display = page.locator('.story-display')
        await expect(frame).toHaveAttribute('data-staged', '')
        await expect(lede).toHaveAttribute('data-flip', '')
        await expect(lede).toHaveCSS('animation-name', 'story-lede-flip')
        await expect(lede.locator('.story-word').first()).toHaveCSS('animation-name', 'story-word')
        await expect(label).toHaveCSS('animation-name', 'story-rise')
        await expect(tile).toHaveCSS('animation-name', 'story-rise')
        const delays = await page.evaluate(() => ['[data-slide-label]', '.story-fact'].map(selector => parseFloat(getComputedStyle(document.querySelector(selector) as Element).animationDelay)))
        for (const seconds of delays) expect(seconds).toBeGreaterThanOrEqual(1.25)
        await expect(lede).toHaveCSS('font-family', /system-ui/)
        await expect(lede).toHaveCSS('font-style', 'normal')
        await expect(lede).toHaveCSS('font-weight', '800')
        await expect(display).toHaveCSS('font-family', /Barlow Condensed/)
        await expect(display).toHaveCSS('font-weight', '900')
        await expect(display).toHaveCSS('font-style', 'italic')
        await expect(display).not.toHaveCSS('text-shadow', 'none')
        await expect(tile.locator('.story-fact-value')).toHaveCSS('font-family', /Barlow Condensed/)
        expect(await page.evaluate(() => document.fonts.check('italic 900 1em "Barlow Condensed"') && document.fonts.check('italic 800 1em "Barlow Condensed"'))).toBe(true)

        await page.evaluate(() => { for (const animation of document.getAnimations()) animation.finish() })
        const colours = await page.evaluate(() => {
            const sample = (value: string) => {
                const probe = document.createElement('span')
                probe.style.color = value
                document.body.append(probe)
                const colour = getComputedStyle(probe).color
                probe.remove()
                return colour
            }
            const colourOf = (selector: string) => getComputedStyle(document.querySelector(selector) as HTMLElement).color
            const overlay = getComputedStyle(document.querySelector('[data-recap-story]') as HTMLElement)
            return {
                marks: ['playtime', 'caps', 'records', 'accent'].map(kind => colourOf(`[data-mark="${kind}"]`)),
                accent: sample(overlay.getPropertyValue('--story-accent')),
                ink: sample(overlay.getPropertyValue('--story-ink')),
                text: [colourOf('.story-lede'), colourOf('.story-display'), colourOf('.story-fact-value')],
                foreground: sample(overlay.getPropertyValue('--color-foreground')),
                dot: getComputedStyle(document.querySelector('[data-slide-label] .story-section') as HTMLElement, '::before').backgroundColor,
            }
        })
        expect(colours.marks).toEqual([colours.accent, colours.accent, colours.accent, colours.accent])
        expect(colours.dot).toBe(colours.accent)
        expect(colours.text).toEqual([colours.ink, colours.ink, colours.ink])
        expect(colours.foreground).toBe(colours.ink)
    })

    test('reduced motion drops the staging and turns every entrance into a plain fade', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await openHarness(page)
        await expect(page.locator('[data-slide-frame]')).not.toHaveAttribute('data-staged', /.*/)
        await expect(page.locator('.story-lede')).not.toHaveAttribute('data-flip', /.*/)
        for (const row of [page.locator('[data-slide-label]'), page.locator('.story-lede'), page.locator('.story-fact').first(), page.locator('.story-joke')]) {
            await expect(row).toHaveCSS('animation-name', 'story-fade')
        }
        const killed = await page.evaluate(() => ['.harness-bar', '.story-blob-1'].map(selector => {
            const style = getComputedStyle(document.querySelector(selector) as Element)
            return Math.max(parseFloat(style.animationDuration) || 0, parseFloat(style.transitionDuration) || 0)
        }))
        expect(killed.every(seconds => seconds < 0.001)).toBe(true)
    })

    test('the story keeps its own look in the Light theme without changing the app theme', async ({ context, page }) => {
        const recap = recapFixture('full')
        await page.addInitScript(() => localStorage.setItem('utbt:theme:v1', JSON.stringify({ id: 'light' })))
        await serveRecapApi(context, { status: ANONYMOUS, players: [recap] })
        await page.goto(`/recap/${recap.year}/${recap.player.id}`)
        await settledSlide(page, null)
        await finishTransitions(page)
        const look = await page.evaluate(() => {
            const sample = (value: string) => {
                const probe = document.createElement('span')
                probe.style.color = value
                document.body.append(probe)
                const colour = getComputedStyle(probe).color
                probe.remove()
                return colour
            }
            const overlay = getComputedStyle(document.querySelector('[data-recap-story]') as HTMLElement)
            const root = getComputedStyle(document.documentElement)
            return {
                theme: document.documentElement.getAttribute('data-theme'),
                hairline: [overlay.getPropertyValue('--color-hairline'), root.getPropertyValue('--color-hairline')],
                foreground: [sample(overlay.getPropertyValue('--color-foreground')), sample(root.getPropertyValue('--color-foreground'))],
                ink: sample(overlay.getPropertyValue('--story-ink')),
                amber: [overlay.getPropertyValue('--color-amber-300'), root.getPropertyValue('--color-amber-300')],
                frame: getComputedStyle(document.querySelector('[data-slide-frame]') as HTMLElement).color,
            }
        })
        expect(look.theme).toBe('light')
        expect(look.hairline[0]).toBe('rgb(255 255 255)')
        expect(look.hairline[1]).not.toBe(look.hairline[0])
        expect(look.foreground[0]).toBe(look.ink)
        expect(look.foreground[1]).not.toBe(look.foreground[0])
        expect(look.amber).toEqual(['oklch(87.9% 0.169 91.605)', 'oklch(0.473 0.137 46.201)'])
        expect(look.frame).toBe(look.ink)
    })
})

test.describe(`content fits at an unusual ${SQUARE.width}×${SQUARE.height} window`, () => {
    test.use({ viewport: SQUARE, contextOptions: { reducedMotion: 'reduce' } })
    test.skip(({ isMobile }) => isMobile, 'the desktop project checks the square window')

    test('a main block taller than its zone is scaled down to fit above the facts', async ({ page }) => {
        await openHarness(page, 'aurum', '&overflow=1')
        await expect(page.locator('[data-harness-tall]')).toBeVisible()
        const scale = () => page.locator('.story-fit').evaluate(fit => new DOMMatrix(getComputedStyle(fit).transform).a)
        await expect.poll(scale).toBeLessThan(0.99)
        expect(await scale()).toBeGreaterThan(0.1)
        expect(await contentBelowTheFacts(page)).toEqual([])
        await expect(page.locator('.story-fact:visible')).toHaveCount(SQUARE.height >= SQUARE.width ? 2 : 4)
    })

    test('without overflow nothing is scaled', async ({ page }) => {
        await openHarness(page)
        await expect(page.locator('.story-fit')).toHaveCSS('transform', 'none')
    })

    for (const [kind, name] of [['player', 'full'], ['community', 'community-2026']] as const) {
        test(`no slide of the ${name} story runs into its facts`, async ({ context, page }) => {
            await page.clock.setFixedTime(TODAY)
            if (kind === 'player') {
                const recap = recapFixture(name as PlayerRecapFixtureName)
                await serveRecapApi(context, { status: LIVE, players: [recap], viewer: ownerOf(recap) })
                await page.goto(`/recap/${recap.year}/${recap.player.id}`)
            } else {
                const recap = communityRecapFixture(name as CommunityRecapFixtureName)
                await serveRecapApi(context, { status: ANONYMOUS, community: [recap] })
                await page.goto(`/recap/${recap.year}`)
            }
            const last = kind === 'player' ? 'summary' : 'community-summary'
            const seen: string[] = []
            let previous: string | null = null
            while (seen.length < MAX_SLIDES) {
                const key = await settledSlide(page, previous)
                if (seen.length === 0) await pauseStory(page)
                seen.push(key)
                expect.soft(await contentBelowTheFacts(page), `${name}, slide ${key}`).toEqual([])
                expect.soft(await overflowOf(page), `${name}, slide ${key}`).toEqual([])
                if (key === last) return
                previous = key
                await stepForward(page)
            }
            throw new Error(`${name} never reached ${last}`)
        })
    }
})
