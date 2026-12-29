import type { Page } from '@playwright/test'
import { listed, rowsOf, shows, steps, tap } from './steps'
import type { MobileRouteEntry, MobileSubView } from './types'

const main = (page: Page) => page.getByRole('main')
const firstDayLink = (page: Page) => main(page).getByRole('link', { name: /^Leaderboard of / }).first()
const firstPlace = (page: Page) => main(page).getByText('#1', { exact: true }).filter({ visible: true }).first()

function board(id: string, label: string, query: string): MobileSubView {
    const current = (page: Page) => page.getByRole('navigation', { name: 'Leaderboards' }).locator('[aria-current="page"]', { hasText: label })
    return { id, label, path: `/map-of-the-day?tab=leaderboards${query}`, ready: steps(shows(current), shows(firstPlace)) }
}

export const dailyMap: MobileRouteEntry = {
    view: 'map-of-the-day',
    tier: 'public',
    path: '/map-of-the-day',
    fixtures: 'daily-map',
    decorative: [],
    ready: steps(
        shows(page => main(page).getByRole('progressbar', { name: 'Shared goal' })),
        listed({
            heading: 'Map of the Day',
            rows: data => rowsOf(data.api('/v2/daily-map/today'), 'top'),
            label: row => row.alias,
            empty: 'Nobody has done it yet. Be the first!',
        }),
    ),
    stress: { pr: 'long-text' },
    subViews: [
        board('streak', 'Current streak', ''),
        board('month', 'This month', '&board=month'),
        board('total', 'All time', '&board=total'),
        { id: 'past', label: 'Past Maps', path: '/map-of-the-day?tab=past', ready: shows(firstDayLink), stress: { pr: 'long-text' } },
        {
            id: 'past-day',
            label: 'Opened past day',
            open: steps(
                tap(page => page.getByRole('navigation', { name: 'Map of the Day tabs' }).getByRole('link', { name: 'Past Maps' })),
                tap(firstDayLink),
            ),
            ready: steps(shows(page => main(page).getByRole('link', { name: 'All past maps' })), shows(firstPlace)),
        },
    ],
}
