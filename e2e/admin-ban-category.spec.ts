import { expect, test, type Locator, type Page } from '@playwright/test'
import type { AdminUserDetail, AdminUserRow, AuditEntry, BanCategory } from '../app/utils/api'
import { horizontalOverflow } from './layout'

const VIEWER = { id: '555555555555', alias: 'Rin' }
const PLAYER = { id: '111111111111', alias: 'Nova' }
const OTHER_PLAYER = { id: '222222222222', alias: 'Kestrel' }
const ROLE_MODERATOR = 1
const ROLE_ADMIN = 2
const WARNING = 'The player loses every Rush title and trophy they have won, and lifting the ban does not give them back.'

type Ban = AdminUserDetail['active_bans'][number]

interface Server {
    bans: Record<string, Ban[]>
    playerRole: number
    audit: AuditEntry[]
    banRequests: unknown[]
    categoryRequests: { banId: string; body: unknown }[]
}

function ban(id: string, reason: string, category?: BanCategory): Ban {
    return { id, reason, start: '2027-01-10T12:00:00+00:00', end: '2027-02-10T12:00:00+00:00', category }
}

function userRow(player: typeof PLAYER, server: Server): AdminUserRow {
    const banned = (server.bans[player.id] ?? []).length > 0
    return {
        id: player.id, alias: player.alias, utbt_role: server.playerRole, registered_at: null, active_title: null,
        banned, ban_reason: null, ban_expires: null, warn_count: 0, ban_count: banned ? 1 : 0,
    }
}

function userDetail(player: typeof PLAYER, server: Server): AdminUserDetail {
    return {
        id: player.id, alias: player.alias, utbt_role: server.playerRole, registered_at: null, flag: null,
        twitch_url: null, cap_count: 12, active_bans: server.bans[player.id] ?? [], warns: [], titles: [],
        ip_history: [], hwid_history: [],
    }
}

function auditRow(overrides: Partial<AuditEntry>): AuditEntry {
    return {
        id: 'audit-1', action: 'cap.disallow', actor_id: VIEWER.id, actor_alias: VIEWER.alias,
        actor_role: ROLE_MODERATOR, actor_title: null, target_type: 'user', target_id: PLAYER.id,
        target_alias: PLAYER.alias, summary: '', details: null, reason: null, ip: null,
        created_at: '2027-01-12T12:00:00+00:00', reverts: null, reverted: false, can_rollback: false,
        ...overrides,
    }
}

async function mockApi(page: Page, section: 'user-management' | 'audit-logs', overrides: Partial<Server> = {}): Promise<Server> {
    const server: Server = {
        bans: {}, playerRole: 0, audit: [], banRequests: [], categoryRequests: [],
        ...overrides,
    }
    const players = [PLAYER, OTHER_PLAYER]

    await page.addInitScript(activeSection => {
        localStorage.setItem('utbt:analyticsConsent:v1', 'denied')
        localStorage.setItem('utbt:adminState:v1', JSON.stringify({ activeSection }))
        localStorage.setItem('utbt:webAuth:v1', JSON.stringify({
            discordId: '555555555555',
            username: 'rin',
            avatar: '',
            accessToken: 'admin-token',
            refreshToken: 'admin-refresh',
            expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        }))
    }, section)

    await page.route(/https:\/\/(api|gateway)\.utbt\.net\/.*/, async route => {
        const request = route.request()
        const url = new URL(request.url())
        const path = url.pathname.replace(/\/$/, '')
        const method = request.method()
        const ok = (data: unknown) => route.fulfill({ json: { success: true, data } })

        if (url.hostname === 'gateway.utbt.net') return route.fulfill({ json: [] })

        const banPath = path.match(/^\/admin\/users\/(\d+)\/ban$/)
        const userPath = path.match(/^\/admin\/users\/(\d+)$/)
        const categoryPath = path.match(/^\/admin\/bans\/([\w-]+)$/)

        if (banPath && method === 'POST') {
            const body = request.postDataJSON() as { reason: string; category: BanCategory }
            server.banRequests.push(body)
            server.bans[banPath[1]] = [ban('ban-new', body.reason, body.category)]
            return ok({ ok: true, targets: ['user'] })
        }
        if (categoryPath && method === 'PATCH') {
            const body = request.postDataJSON() as { category: BanCategory }
            server.categoryRequests.push({ banId: categoryPath[1], body })
            for (const row of Object.values(server.bans).flat()) {
                if (row.id === categoryPath[1]) row.category = body.category
            }
            return ok({ ok: true, changed: true, category: body.category })
        }
        if (userPath) {
            const player = players.find(item => item.id === userPath[1])
            return ok(userDetail(player ?? PLAYER, server))
        }
        if (path === '/admin/users') return ok({ items: players.map(player => userRow(player, server)) })
        if (path === '/admin/users/count') return ok({ count: players.length })
        if (path === '/admin/titles') return ok({ items: [] })
        if (path === '/admin/audit') return ok({ items: server.audit })
        if (path === '/admin/audit/count') return ok({ count: server.audit.length })
        if (path === '/users/me') return ok({ ...VIEWER, utbt_role: ROLE_MODERATOR, twitch_url: null })
        if (path === '/user_state') return ok({ state: {}, seen: {}, updated_at: null })
        if (path === '/launcher/activity/latest') return route.fulfill({ status: 404, json: { success: false, error: 'Not found' } })
        if (path === '/v2/summary') {
            return ok({ global: { newMaps: 0, newRecords: 0 }, achievements: [], recentWorldRecords: [], newMaps: [], latestPatch: null })
        }
        return ok([])
    })

    return server
}

function modals(page: Page) {
    return page.locator('[data-modal-backdrop]')
}

async function manage(page: Page, alias: string): Promise<Locator> {
    const rows = page.getByRole('row').or(page.getByRole('listitem'))
    await rows.filter({ hasText: alias }).getByRole('button', { name: 'Manage' }).click()
    const dialog = modals(page).first()
    await expect(dialog.getByRole('heading', { name: alias })).toBeVisible()
    await expect(dialog.getByText('Connection History')).toBeVisible()
    return dialog
}

async function openPlayer(page: Page, alias = PLAYER.alias) {
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'User Management', exact: true })).toBeVisible()
    return manage(page, alias)
}

function categoryOf(scope: Locator) {
    const group = scope.getByRole('group', { name: 'Category' })
    return {
        group,
        cheating: group.getByRole('radio', { name: 'Cheating' }),
        other: group.getByRole('radio', { name: 'Other' }),
    }
}

function confirmation(page: Page) {
    return modals(page).nth(1)
}

test('the ban button stays disabled until staff choose a category', async ({ page }) => {
    const server = await mockApi(page, 'user-management')
    const dialog = await openPlayer(page)
    const category = categoryOf(dialog)
    const banButton = dialog.getByRole('button', { name: 'Ban', exact: true })

    await dialog.getByPlaceholder('Reason').last().fill('Speed hack')
    await expect(category.cheating).not.toBeChecked()
    await expect(category.other).not.toBeChecked()
    await expect(banButton).toBeDisabled()
    await expect(dialog.getByText(WARNING)).toHaveCount(0)

    await category.other.check()
    await expect(banButton).toBeEnabled()
    expect(server.banRequests).toEqual([])
})

test('an Other ban is sent with its category and never warns', async ({ page }) => {
    const server = await mockApi(page, 'user-management')
    const dialog = await openPlayer(page)

    await dialog.getByPlaceholder('Reason').last().fill('Abuse in chat')
    await categoryOf(dialog).other.check()
    await expect(dialog.getByText(WARNING)).toHaveCount(0)

    await dialog.getByRole('button', { name: 'Ban', exact: true }).click()
    await expect(confirmation(page).getByText('Abuse in chat')).toBeVisible()
    await expect(confirmation(page).getByText(WARNING)).toHaveCount(0)
    await confirmation(page).getByRole('button', { name: 'Ban Player' }).click()

    await expect(categoryOf(dialog).other).toBeChecked()
    expect(server.banRequests).toEqual([
        { length_minutes: 1440, reason: 'Abuse in chat', category: 'other', ban_user: true, ban_hwid: true, ban_ip: true },
    ])
})

test('a Cheating ban warns in the form and in the confirmation and is sent as cheating', async ({ page }) => {
    const server = await mockApi(page, 'user-management')
    const dialog = await openPlayer(page)

    await dialog.getByPlaceholder('Reason').last().fill('Speed hack')
    await categoryOf(dialog).cheating.check()
    await expect(dialog.getByText(WARNING)).toBeVisible()

    await dialog.getByRole('button', { name: 'Ban', exact: true }).click()
    await expect(confirmation(page).getByText(WARNING)).toBeVisible()
    await confirmation(page).getByRole('button', { name: 'Ban Player' }).click()

    await expect(categoryOf(dialog).cheating).toBeChecked()
    expect(server.banRequests).toEqual([expect.objectContaining({ category: 'cheating' })])
})

test('a category chosen for one player is not chosen for the next', async ({ page }) => {
    await mockApi(page, 'user-management')
    const dialog = await openPlayer(page)
    await categoryOf(dialog).cheating.check()
    await dialog.getByRole('button', { name: 'Close modal' }).click()
    await expect(modals(page)).toHaveCount(0)

    const next = await manage(page, OTHER_PLAYER.alias)

    await expect(categoryOf(next).cheating).not.toBeChecked()
    await expect(categoryOf(next).other).not.toBeChecked()
    await expect(next.getByText(WARNING)).toHaveCount(0)
})

test('the previous player is gone while the next one loads, so no category is carried over', async ({ page }) => {
    await mockApi(page, 'user-management')
    const dialog = await openPlayer(page)
    await dialog.getByRole('button', { name: 'Close modal' }).click()
    await expect(modals(page)).toHaveCount(0)

    let release = () => {}
    const held = new Promise<void>(resolve => { release = resolve })
    await page.route(`https://api.utbt.net/admin/users/${OTHER_PLAYER.id}`, async route => {
        await held
        await route.fallback()
    })
    const rows = page.getByRole('row').or(page.getByRole('listitem'))
    await rows.filter({ hasText: OTHER_PLAYER.alias }).getByRole('button', { name: 'Manage' }).click()
    const next = modals(page).first()

    await expect(next.getByText('Loading…')).toBeVisible()
    await expect(categoryOf(next).group).toHaveCount(0)

    release()
    await expect(next.getByRole('heading', { name: OTHER_PLAYER.alias })).toBeVisible()
    await expect(categoryOf(next).cheating).not.toBeChecked()
    await expect(categoryOf(next).other).not.toBeChecked()
})

test('changing an active ban to Cheating asks first with the warning, then shows the new category', async ({ page }) => {
    const server = await mockApi(page, 'user-management', { bans: { [PLAYER.id]: [ban('ban-1', 'Speed hack', 'other')] } })
    const dialog = await openPlayer(page)
    const category = categoryOf(dialog)

    await expect(category.other).toBeChecked()
    await expect(dialog.getByText(WARNING)).toHaveCount(0)

    await category.cheating.click()
    await expect(confirmation(page).getByText(WARNING)).toBeVisible()
    await confirmation(page).getByRole('button', { name: 'Cancel' }).click()
    await expect(category.other).toBeChecked()
    expect(server.categoryRequests).toEqual([])

    await category.cheating.click()
    await confirmation(page).getByRole('button', { name: 'Change Category' }).click()

    await expect(category.cheating).toBeChecked()
    await expect(category.other).not.toBeChecked()
    await expect(modals(page)).toHaveCount(1)
    expect(server.categoryRequests).toEqual([{ banId: 'ban-1', body: { category: 'cheating' } }])
})

test('changing an active ban to Other asks without the warning', async ({ page }) => {
    const server = await mockApi(page, 'user-management', { bans: { [PLAYER.id]: [ban('ban-1', 'Speed hack', 'cheating')] } })
    const dialog = await openPlayer(page)
    const category = categoryOf(dialog)

    await expect(category.cheating).toBeChecked()
    await category.other.click()
    await expect(confirmation(page)).toContainText('Change the category of the ban on Nova to Other?')
    await expect(confirmation(page).getByText(WARNING)).toHaveCount(0)
    await confirmation(page).getByRole('button', { name: 'Change Category' }).click()

    await expect(category.other).toBeChecked()
    expect(server.categoryRequests).toEqual([{ banId: 'ban-1', body: { category: 'other' } }])
})

test('every active ban shows its category and is changed on its own', async ({ page }) => {
    const server = await mockApi(page, 'user-management', {
        bans: { [PLAYER.id]: [ban('ban-1', 'Abuse in chat'), ban('ban-2', 'Speed hack', 'cheating')] },
    })
    const dialog = await openPlayer(page)
    const first = categoryOf(dialog.getByRole('listitem').filter({ hasText: 'Abuse in chat' }))
    const second = categoryOf(dialog.getByRole('listitem').filter({ hasText: 'Speed hack' }))

    await expect(first.other).toBeChecked()
    await expect(second.cheating).toBeChecked()

    await first.cheating.click()
    await confirmation(page).getByRole('button', { name: 'Change Category' }).click()

    await expect(first.cheating).toBeChecked()
    await expect(second.cheating).toBeChecked()
    expect(server.categoryRequests).toEqual([{ banId: 'ban-1', body: { category: 'cheating' } }])

    await dialog.getByRole('button', { name: 'Remove Ban' }).click()
    await expect(confirmation(page)).toContainText('Remove all 2 active bans on Nova?')
})

test('staff who cannot ban the player see the category but cannot change it', async ({ page }) => {
    await mockApi(page, 'user-management', { playerRole: ROLE_ADMIN, bans: { [PLAYER.id]: [ban('ban-1', 'Speed hack', 'other')] } })
    const dialog = await openPlayer(page)
    const category = categoryOf(dialog)

    await expect(category.other).toBeChecked()
    await expect(category.other).toBeDisabled()
    await expect(category.cheating).toBeDisabled()
})

for (const viewport of [{ width: 360, height: 780 }, { width: 1920, height: 1080 }]) {
    test(`the ban form and its warning fit ${viewport.width} px`, async ({ page }) => {
        await page.setViewportSize(viewport)
        await mockApi(page, 'user-management')
        const dialog = await openPlayer(page)

        await categoryOf(dialog).cheating.check()
        await expect(dialog.getByText(WARNING)).toBeVisible()

        expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1)
        const fits = await dialog.getByText(WARNING).evaluate(node => {
            const box = node.getBoundingClientRect()
            return box.left >= 0 && box.right <= document.documentElement.clientWidth
        })
        expect(fits).toBe(true)
    })
}

async function openAuditEntry(page: Page, summary: string) {
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Audit Logs', exact: true })).toBeVisible()
    const entry = page.getByRole('row').or(page.getByRole('listitem')).filter({ hasText: summary }).first()
    await expect(entry).toBeVisible()
    const details = entry.getByRole('button', { name: 'Details' })
    if (await details.count()) await details.click()
    else await entry.getByRole('cell').first().click()
    await expect(page.getByText('Changes', { exact: true })).toBeVisible()
}

test('the audit log describes a category change', async ({ page }) => {
    const summary = 'Changed the ban category of Nova from other to cheating'
    await mockApi(page, 'audit-logs', {
        audit: [auditRow({
            action: 'user.ban_category', summary,
            details: { before: { ban_id: 'ban-1', category: 'other' }, after: { ban_id: 'ban-1', category: 'cheating' } },
        })],
    })

    await openAuditEntry(page, summary)

    await expect(page.getByText(summary).filter({ visible: true }).first()).toBeVisible()
    await expect(page.getByText('cheating', { exact: true })).toBeVisible()
})

test('a change made by the system reads as System in the audit log', async ({ page }) => {
    await mockApi(page, 'audit-logs', {
        audit: [auditRow({
            actor_id: null, actor_alias: 'System', actor_role: 0, target_type: 'cap',
            target_id: 'f186dbb5-0000-4000-8000-000000000001', target_alias: null,
            summary: 'Disallowed a cap', reason: 'World record not verified within 24 hours', can_rollback: true,
        })],
    })

    await openAuditEntry(page, 'Disallowed cap f186dbb5')

    await expect(page.getByText('System', { exact: true }).filter({ visible: true }).first()).toBeVisible()
    await expect(page.getByText('World record not verified within 24 hours').filter({ visible: true }).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Roll back' })).toBeVisible()
})
