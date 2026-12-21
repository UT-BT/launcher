import { expect, test, type Page } from '@playwright/test'
import { mapUploadFixture } from '../app/utils/fixtures/mapUploadFixtures'

const ROLE_MODERATOR = 1
const ROLE_ADMIN = 2
const VIEWER = { id: '555555555555', alias: 'Rin' }

interface Server {
    patches: unknown[]
}

async function mockApi(page: Page, role: number): Promise<Server> {
    const server: Server = { patches: [] }
    const draft = mapUploadFixture('draftScreenshotEmbedded')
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
        if (path === `/admin/map-uploads/drafts/${draft.id}` && method === 'GET') {
            await route.fulfill({ json: { success: true, data: draft } })
            return
        }
        if (path === `/admin/map-uploads/drafts/${draft.id}` && method === 'PATCH') {
            const body = request.postDataJSON() as { acknowledgements?: Partial<typeof draft.acknowledgements> }
            server.patches.push(body)
            const acknowledgements = { ...draft.acknowledgements, ...body.acknowledgements }
            await route.fulfill({ json: { success: true, data: { ...draft, acknowledgements } } })
            return
        }
        if (path.startsWith(`/admin/map-uploads/drafts/${draft.id}/screenshot`)) {
            await route.fulfill({ status: 404, json: { success: false, error: 'Not found' } })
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

async function openBar(page: Page) {
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Map Uploads', exact: true })).toBeVisible()
    await page.getByRole('region', { name: 'Drafts' }).getByText('CTF-BT-Bar').click()
    await expect(page.getByText('The code can do something dangerous and needs an Admin to read it')).toBeVisible()
}

test('the report lists what the dangerous code can reach and the objects it uses', async ({ page }) => {
    await mockApi(page, ROLE_MODERATOR)
    await openBar(page)

    const finding = page.getByRole('listitem').filter({ hasText: 'The code can do something dangerous and needs an Admin to read it' })
    await expect(finding.getByText('Can reach')).toBeVisible()
    await expect(finding.getByText('Network', { exact: true })).toBeVisible()
    await expect(finding.getByText('Console and clipboard', { exact: true })).toBeVisible()
    await expect(finding.getByText('IpDrv.TcpLink', { exact: true })).toBeVisible()
    await expect(finding.getByText('ConsoleCommand', { exact: true })).toBeVisible()
    await expect(page.getByText('The code hooks into players and the game')).toBeVisible()
})

test("a Moderator sees the map code acknowledgement disabled with the reason", async ({ page }) => {
    const server = await mockApi(page, ROLE_MODERATOR)
    await openBar(page)

    const tick = page.getByRole('checkbox', { name: /I've read this map's code/ })
    await expect(tick).toBeDisabled()
    await expect(tick).toHaveAccessibleDescription('Only an Admin can tick this. Ask an Admin to read the code.')
    await expect(page.getByRole('checkbox', { name: /I reviewed the code in this archive/ })).toBeEnabled()
    expect(server.patches).toEqual([])
})

test('an Admin ticks the map code acknowledgement and only that key is sent', async ({ page }) => {
    const server = await mockApi(page, ROLE_ADMIN)
    await openBar(page)

    const tick = page.getByRole('checkbox', { name: /I've read this map's code/ })
    await expect(tick).toBeEnabled()
    await tick.check()

    await expect.poll(() => server.patches).toEqual([{ acknowledgements: { dangerous_code: true } }])
    await expect(tick).toBeChecked()
})

test('forbidden code shows with no tick box and keeps Publish closed after an Admin ticks everything', async ({ page }) => {
    const server = await mockApi(page, ROLE_ADMIN)
    await openBar(page)

    const finding = page.getByRole('listitem').filter({ hasText: /Forbidden code/ })
    await expect(finding.getByText('This upload contains a native program or loader/anti-cheat code. Remove it to publish.')).toBeVisible()
    await expect(finding.getByText('R5a: native_code in BarMod.BarRelay.Connect', { exact: true })).toBeVisible()
    await expect(finding.getByRole('checkbox')).toHaveCount(0)

    const notice = page.getByTestId('forbidden-code')
    await expect(notice.getByText('Forbidden code', { exact: true })).toBeVisible()
    await expect(notice.getByText('This upload contains a native program or loader/anti-cheat code. Remove it to publish.')).toBeVisible()
    await expect(notice.getByText('BarMod', { exact: true })).toBeVisible()
    await expect(notice.getByRole('checkbox')).toHaveCount(0)

    await page.getByRole('checkbox', { name: /I reviewed the code in this archive/ }).check()
    await page.getByRole('checkbox', { name: /I've read this map's code/ }).check()
    await expect.poll(() => Object.assign({}, ...server.patches.map((patch) => (patch as { acknowledgements?: object }).acknowledgements)))
        .toEqual({ code_package: true, dangerous_code: true })

    await expect(page.getByRole('complementary', { name: 'Publish' }).getByRole('button', { name: 'Publish', exact: true })).toBeDisabled()
})
