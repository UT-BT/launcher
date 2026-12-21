import { expect, test, type Page } from '@playwright/test'
import { mapUploadFixture, type MapUploadSuccessFixtureName } from '../app/utils/fixtures/mapUploadFixtures'
import type { Draft } from '../app/utils/mapUploadTypes'

const ROLE_MODERATOR = 1
const ROLE_ADMIN = 2
const VIEWER = { id: '555555555555', alias: 'Rin' }
const DRAFT_PATH = /^\/admin\/map-uploads\/drafts\/(\d+)$/

type DraftFixture = Extract<MapUploadSuccessFixtureName, 'draft' | 'draftPatch' | 'draftScreenshotDelete' | 'draftCodeReviewPending' | 'draftCodeReviewFlagged' | 'draftCodeReviewDenied'>

interface Server {
    draft: Draft
    reads: number
    patches: unknown[]
}

function applyPatch(draft: Draft, body: { acknowledgements?: Partial<Draft['acknowledgements']> }): Draft {
    const acknowledgements = { ...draft.acknowledgements, ...body.acknowledgements }
    const review = draft.report.code_review
    const blocks = draft.blocks.filter((block) =>
        !(block.code === 'code_review_flagged' && acknowledgements.code_review)
        && !(block.code === 'code_review_denied' && acknowledgements.code_review_override !== null)
        && !(block.code === 'dangerous_code' && acknowledgements.dangerous_code))
    return {
        ...draft,
        acknowledgements,
        blocks,
        status: blocks.length === 0 ? 'ready' : draft.status,
        report: { code_review: review && { ...review, override_reason: acknowledgements.code_review_override } },
    }
}

async function mockApi(page: Page, role: number, fixture: DraftFixture, edit: (draft: Draft) => Draft = (draft) => draft): Promise<Server> {
    const server: Server = { draft: edit(mapUploadFixture(fixture)), reads: 0, patches: [] }
    const drafts = mapUploadFixture('drafts')

    await page.addInitScript(() => {
        localStorage.setItem('utbt:analyticsConsent:v1', 'denied')
        localStorage.setItem('utbt:adminState:v1', JSON.stringify({ activeSection: 'map-uploads' }))
        localStorage.setItem('utbt:webAuth:v1', JSON.stringify({
            discordId: '555555555555',
            username: 'rin',
            avatar: '',
            accessToken: 'admin-token',
            refreshToken: 'admin-refresh',
            expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        }))
    })

    await page.route(/https:\/\/(api|gateway)\.utbt\.net\/.*/, async route => {
        const request = route.request()
        const url = new URL(request.url())
        if (url.hostname === 'gateway.utbt.net') {
            await route.fulfill({ json: [] })
            return
        }
        const path = url.pathname.replace(/\/$/, '')
        const method = request.method()

        if (path === '/admin/map-uploads/drafts' && method === 'GET') {
            await route.fulfill({ json: { success: true, data: drafts } })
            return
        }
        if (DRAFT_PATH.test(path) && method === 'GET') {
            server.reads += 1
            await route.fulfill({ json: { success: true, data: server.draft } })
            return
        }
        if (DRAFT_PATH.test(path) && method === 'PATCH') {
            const body = request.postDataJSON() as { acknowledgements?: Partial<Draft['acknowledgements']> }
            server.patches.push(body)
            server.draft = applyPatch(server.draft, body)
            await route.fulfill({ json: { success: true, data: server.draft } })
            return
        }
        if (path.includes('/screenshot')) {
            await route.fulfill({ status: 404, json: { success: false, error: 'Not found' } })
            return
        }
        if (path === '/admin/map-tags') {
            await route.fulfill({ json: { success: true, data: [] } })
            return
        }
        if (path === '/users/me') {
            await route.fulfill({ json: { success: true, data: { ...VIEWER, utbt_role: role, twitch_url: null } } })
            return
        }
        if (path === '/user_state') {
            await route.fulfill({ json: { success: true, data: { state: {}, seen: {}, updated_at: null } } })
            return
        }
        if (path === '/launcher/activity/latest') {
            await route.fulfill({ status: 404, json: { success: false, error: 'Not found' } })
            return
        }
        if (path === '/v2/summary') {
            await route.fulfill({
                json: {
                    success: true,
                    data: { global: { newMaps: 0, newRecords: 0 }, achievements: [], recentWorldRecords: [], newMaps: [], latestPatch: null },
                },
            })
            return
        }
        await route.fulfill({ json: { success: true, data: [] } })
    })

    return server
}

async function openFoo(page: Page) {
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Map Uploads', exact: true })).toBeVisible()
    await page.getByRole('region', { name: 'Drafts' }).getByText('CTF-BT-Foo').click()
    const panel = page.getByRole('region', { name: 'AI review' })
    await expect(panel).toBeVisible()
    return panel
}

function publishPanel(page: Page) {
    return page.getByRole('complementary', { name: 'Publish' })
}

test.describe('AI review panel', () => {
    test.use({ viewport: { width: 1920, height: 1080 } })

    test('shows the verdict, summary, gameplay, findings with evidence, model and cost for an allowed map', async ({ page }) => {
        await mockApi(page, ROLE_ADMIN, 'draft')
        const panel = await openFoo(page)

        await expect(panel.getByText('Allowed', { exact: true })).toBeVisible()
        await expect(panel.getByText('FooMod.u moves a platform and plays a sound when a player reaches the flag room.', { exact: false })).toBeVisible()
        await expect(panel.getByText('Moves a platform between two points while a player stands on it.')).toBeVisible()
        await expect(panel.getByText('FooMod.FooTrigger', { exact: true })).toBeVisible()
        const info = panel.getByRole('region', { name: 'Info findings' })
        await expect(info.getByText('FooTrigger.Touch', { exact: true })).toBeVisible()
        await expect(info.getByText('Something else', { exact: true })).toBeVisible()
        await expect(info.locator('pre code')).toHaveText("0004  PlaySound(Sound'FooAmb.Door')")
        await expect(panel.getByText(/^Read by claude-opus-5-5, /)).toBeVisible()
        await expect(panel.getByText('Cost $0.28 (21,000 in, 10,000 out)')).toBeVisible()

        const checks = page.getByRole('region', { name: 'Checks' })
        const box = async (locator: typeof panel) => (await locator.boundingBox())?.y ?? 0
        expect(await box(panel)).toBeLessThan(await box(checks))
        await expect(publishPanel(page).getByRole('button', { name: 'Publish', exact: true })).toBeEnabled()
    })

    test('renders evidence as text, never as HTML', async ({ page }) => {
        await mockApi(page, ROLE_ADMIN, 'draftCodeReviewFlagged', (draft) => {
            const review = draft.report.code_review
            if (!review) return draft
            const findings = review.findings.map((finding) => ({ ...finding, evidence: ['0001  <img src=x onerror="window.__pwned=1"><b>bold</b>'] }))
            return { ...draft, report: { code_review: { ...review, findings } } }
        })
        const panel = await openFoo(page)

        const code = panel.locator('pre code')
        await expect(code).toHaveText('0001  <img src=x onerror="window.__pwned=1"><b>bold</b>')
        await expect(code.locator('img, b')).toHaveCount(0)
        expect(await page.evaluate(() => (window as unknown as { __pwned?: number }).__pwned)).toBeUndefined()
    })

    test('shows the spinner while pending, polls, and the gate waits for the review', async ({ page }) => {
        const server = await mockApi(page, ROLE_ADMIN, 'draftCodeReviewPending')
        const panel = await openFoo(page)

        await expect(panel.getByRole('status')).toHaveText("Reading the map's code, about a minute")
        await expect(panel.getByText('Allowed', { exact: true })).toHaveCount(0)
        await expect(publishPanel(page).getByText('The AI review is still running', { exact: true })).toBeVisible()
        await expect(publishPanel(page).getByRole('button', { name: 'Publish', exact: true })).toBeDisabled()
        await expect(page.getByRole('checkbox', { name: /I've read the AI review/ })).toHaveCount(0)

        const reads = server.reads
        server.draft = mapUploadFixture('draftCodeReviewFlagged')
        await expect.poll(() => server.reads, { timeout: 10_000 }).toBeGreaterThan(reads)
        await expect(panel.getByText('Needs a review', { exact: true })).toBeVisible()
        await expect(panel.getByRole('status')).toHaveCount(0)
    })

    test('shows a failed review as a review with its reason', async ({ page }) => {
        await mockApi(page, ROLE_ADMIN, 'draftScreenshotDelete')
        const panel = await openFoo(page)

        await expect(panel.getByText('Needs a review', { exact: true })).toBeVisible()
        await expect(panel.getByText("The AI couldn't finish the review, so an Admin must read the code.")).toBeVisible()
        await expect(panel.getByText('AI review is turned off', { exact: true })).toBeVisible()
        await expect(panel.getByText('Read by an Admin', { exact: true })).toBeVisible()
        await expect(page.getByRole('checkbox', { name: /I've read the AI review/ })).toBeChecked()
    })

    test('shows a denied review and its override reason once an Admin overrode it', async ({ page }) => {
        await mockApi(page, ROLE_ADMIN, 'draftPatch')
        const panel = await openFoo(page)

        await expect(panel.getByText('Denied', { exact: true })).toBeVisible()
        await expect(panel.getByText('Overridden', { exact: true })).toBeVisible()
        await expect(panel.getByText("An Admin overrode the AI's decision")).toBeVisible()
        await expect(panel.getByRole('region', { name: 'High findings' }).getByText('Sends player data out of the game', { exact: true })).toBeVisible()
        await expect(publishPanel(page).getByText("An Admin overrode the AI's decision", { exact: true })).toBeVisible()
        await expect(publishPanel(page).getByRole('button', { name: 'Publish', exact: true })).toBeEnabled()
    })
})

test.describe('AI review controls', () => {
    test.use({ viewport: { width: 1920, height: 1080 } })

    test('a Moderator sees the review tick disabled with the reason', async ({ page }) => {
        const server = await mockApi(page, ROLE_MODERATOR, 'draftCodeReviewFlagged')
        await openFoo(page)

        const tick = page.getByRole('checkbox', { name: /I've read the AI review/ })
        await expect(tick).toBeDisabled()
        await expect(tick).toHaveAccessibleDescription('Only an Admin can tick this. Ask an Admin to read the AI review.')
        await expect(publishPanel(page).getByText('An Admin must read the AI review', { exact: true })).toBeVisible()
        expect(server.patches).toEqual([])
    })

    test('an Admin ticks the review and only that key is sent', async ({ page }) => {
        const server = await mockApi(page, ROLE_ADMIN, 'draftCodeReviewFlagged')
        await openFoo(page)

        const tick = page.getByRole('checkbox', { name: /I've read the AI review/ })
        await tick.check()

        await expect.poll(() => server.patches).toEqual([{ acknowledgements: { code_review: true } }])
        await expect(tick).toBeChecked()
        await expect(publishPanel(page).getByText('An Admin read the AI review', { exact: true })).toBeVisible()
    })

    test('a Moderator sees the override disabled with the reason', async ({ page }) => {
        const server = await mockApi(page, ROLE_MODERATOR, 'draftCodeReviewDenied')
        await openFoo(page)

        const reason = page.getByRole('textbox', { name: "Why the AI's decision is wrong" })
        const override = page.getByRole('button', { name: "Override the AI's decision", exact: true })
        const why = "Only an Admin can override the AI's decision. Ask an Admin to read the AI review."
        await expect(reason).toBeDisabled()
        await expect(override).toBeDisabled()
        await expect(reason).toHaveAccessibleDescription(why)
        await expect(override).toHaveAccessibleDescription(why)
        await expect(page.getByRole('checkbox', { name: /I've read the AI review/ })).toHaveCount(0)
        await expect(publishPanel(page).getByText("An Admin must override the AI's decision", { exact: true })).toBeVisible()
        expect(server.patches).toEqual([])
    })

    test('an Admin overrides a denied review with a reason of at least 10 characters', async ({ page }) => {
        const server = await mockApi(page, ROLE_ADMIN, 'draftCodeReviewDenied')
        await openFoo(page)

        const reason = page.getByRole('textbox', { name: "Why the AI's decision is wrong" })
        const override = page.getByRole('button', { name: "Override the AI's decision", exact: true })
        await expect(override).toBeDisabled()
        await reason.fill('  too short ')
        await expect(page.getByText('Write at least 10 characters.')).toBeVisible()
        await expect(override).toBeDisabled()
        await reason.fill('  The login read is a test stub; I read the code with the author.  ')
        await override.click()

        await expect.poll(() => server.patches).toEqual([
            { acknowledgements: { code_review_override: 'The login read is a test stub; I read the code with the author.' } },
        ])
        const panel = page.getByRole('region', { name: 'AI review' })
        await expect(panel.getByText('Overridden', { exact: true })).toBeVisible()
        await expect(panel.getByText('The login read is a test stub; I read the code with the author.')).toBeVisible()
        await expect(publishPanel(page).getByText("An Admin overrode the AI's decision", { exact: true })).toBeVisible()
        await expect(publishPanel(page).getByRole('button', { name: 'Publish', exact: true })).toBeDisabled()
    })
})

test.describe('AI review on a phone', () => {
    test.use({ viewport: { width: 360, height: 780 } })

    test('fits the screen and scrolls long evidence inside its code block', async ({ page }) => {
        await mockApi(page, ROLE_ADMIN, 'draftCodeReviewDenied', (draft) => {
            const review = draft.report.code_review
            if (!review) return draft
            const findings = review.findings.map((finding) => ({ ...finding, evidence: [`0020  Line = Auth.GetPropertyText("${'ServerPassword'.repeat(12)}")`] }))
            return { ...draft, report: { code_review: { ...review, findings } } }
        })
        const panel = await openFoo(page)

        const code = panel.locator('pre')
        await expect(code).toBeVisible()
        const panelBox = await panel.boundingBox()
        expect(panelBox && panelBox.x + panelBox.width).toBeLessThanOrEqual(360)
        expect(await code.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
        await expect(page.getByRole('textbox', { name: "Why the AI's decision is wrong" })).toBeVisible()
    })
})
