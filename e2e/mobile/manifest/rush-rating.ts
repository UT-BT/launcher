import type { Page } from '@playwright/test'
import { listed, rowsOf, shows } from './steps'
import type { MobileRouteEntry, MobileSubView } from './types'

function tab(id: string, label: string): MobileSubView {
    const current = (page: Page) => page.getByRole('navigation', { name: 'Rush Rating tabs' }).locator('[aria-current="page"]', { hasText: label })
    return { id, label, path: `/rush-rating?tab=${id}`, ready: shows(current) }
}

export const rushRating: MobileRouteEntry = {
    view: 'rush-rating',
    tier: 'public',
    path: '/rush-rating',
    fixtures: 'rush-rating',
    decorative: [],
    ready: listed({
        heading: 'Rush Rating',
        rows: data => rowsOf(data.api('/v2/rush/ratings', 'limit=10&offset=0'), 'rows'),
        label: row => row.alias,
        empty: 'No ranked rushers yet.',
    }),
    stress: { pr: 'long-text' },
    subViews: [
        tab('month', 'This Month'),
        tab('year', 'This Year'),
        tab('winners', 'Past Winners'),
    ],
}
