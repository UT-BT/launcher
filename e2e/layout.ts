import type { Page } from '@playwright/test'

export async function horizontalOverflow(page: Page): Promise<number> {
    return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
}

export async function historyAtPageEntry(page: Page) {
    await page.waitForFunction(() => !(window.history.state && typeof window.history.state === 'object' && 'overlay' in window.history.state))
}
