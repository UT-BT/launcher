import { RECAP_PLAYER, RECAP_YEAR } from '../fixtures/synthetic/recap'
import { shows } from './steps'
import type { MobileRouteEntry, RuleSkip } from './types'

const FULL_WINDOW: RuleSkip[] = [
    { rule: 'top-bar-visible', reason: 'the story is a full-window view that covers the top bar on purpose; its own Close button leaves it' },
    { rule: 'rotation-recovers', reason: 'the story covers the shell on purpose and does not scroll, so the shell top it checks is never on screen' },
]

const storyShows = (key: string) => shows(page => page.locator(`[data-recap-story] [data-story-slide="${key}"]`))

const storyStarts = shows(page => page.locator('[data-recap-story] [data-slide-frame]').first())

export const recap: MobileRouteEntry = {
    view: 'recap',
    tier: 'public',
    path: '/recap',
    fixtures: 'recap',
    decorative: [],
    ready: storyShows('community-summary'),
    skip: FULL_WINDOW,
}

export const recapYear: MobileRouteEntry = {
    view: 'recap-year',
    tier: 'public',
    path: `/recap/${RECAP_YEAR}`,
    fixtures: 'recap',
    decorative: [],
    ready: storyShows('community-summary'),
    skip: FULL_WINDOW,
}

export const recapPlayer: MobileRouteEntry = {
    view: 'recap-player',
    tier: 'public',
    path: `/recap/${RECAP_YEAR}/${RECAP_PLAYER.player.id}`,
    fixtures: 'recap',
    decorative: [],
    ready: storyStarts,
    skip: FULL_WINDOW,
}
