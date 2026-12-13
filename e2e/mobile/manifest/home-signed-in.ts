import type { Page } from '@playwright/test'
import { VIEWER } from '../fixtures/synthetic/people'
import { signedInStorage } from '../fixtures/synthetic/session'
import { heading, modalHeading, opens, shows, steps } from './steps'
import { MODAL_ROOT, type MobileRouteEntry } from './types'

async function opensSettings(page: Page) {
    const card = page.locator('[aria-haspopup="menu"]').filter({ hasText: VIEWER.alias }).filter({ visible: true }).first()
    const onScreen = await card.evaluate(element => {
        const box = element.getBoundingClientRect()
        return box.right > 0 && box.left < window.innerWidth
    })
    if (!onScreen) await page.getByRole('button', { name: 'Open navigation' }).click()
    await card.click()
    await page.getByRole('menuitem', { name: 'Settings' }).click()
    await modalHeading(page, 'Settings').waitFor()
}

async function opensFriendsDock(page: Page) {
    await page.locator('[data-friends-pill]').click()
    await page.locator(MODAL_ROOT).locator('[data-friends-dock-panel]').getByRole('tab', { name: /^Friends/ }).waitFor()
}

export const homeSignedIn: MobileRouteEntry = {
    view: 'home',
    id: 'home:signed-in',
    tier: 'role-gated',
    path: '/',
    fixtures: 'home-signed-in',
    decorative: ['column 1'],
    storage: signedInStorage(),
    ready: steps(heading('Your Latest Caps'), shows(page => page.getByRole('button', { name: 'See More' }))),
    modals: [
        {
            id: 'history',
            label: 'Recent caps history',
            open: opens(page => page.getByRole('button', { name: 'See More' }), 'Recent Caps History'),
        },
        {
            id: 'settings',
            label: 'Settings',
            open: opensSettings,
        },
        {
            id: 'friends-dock',
            label: 'Friends dock',
            open: opensFriendsDock,
        },
    ],
}
