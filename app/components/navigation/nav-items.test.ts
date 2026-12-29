import { describe, expect, it } from 'vitest'
import type { UserProfile } from '@/app/utils/api'
import type { EventAttention, EventAttentionMap } from '@/app/utils/eventAttention'
import { ROLE } from '@/app/utils/roles'
import {
    attentionNavBadge, BASE_NAV_SECTIONS, buildNavSections, eventSlugOfView, isEventLinkLive, isNavItemActive,
    navItemCaption, navItemDestination, newSinceVisitBadge, resolveNavBadge, type NavItem,
} from './nav-items'

const mapsItem: NavItem = { id: 'maps', label: 'Maps', icon: () => null }
const eventsItem = BASE_NAV_SECTIONS.flatMap(section => section.items).find(item => item.id === 'events')!
const cupItem = BASE_NAV_SECTIONS.flatMap(section => section.items).find(item => item.id === 'cup-2v2-2026')!
const cupSlug = cupItem.eventLink!.slug

function attention(patch: Partial<EventAttention> = {}): EventAttention {
    return { offersToAnswer: 0, matchesToSchedule: 0, invitations: 0, pickBanOpen: false, ...patch }
}

describe('isNavItemActive', () => {
    describe('a plain item', () => {
        it('is active when the current view equals its id', () => {
            expect(isNavItemActive(mapsItem, 'maps', {})).toBe(true)
        })

        it('is inactive when the current view differs', () => {
            expect(isNavItemActive(mapsItem, 'players', {})).toBe(false)
        })

        it('leaves Events inactive on an event page', () => {
            expect(isNavItemActive(eventsItem, 'event-detail', { eventSlug: '2v2-cup-2026' })).toBe(false)
            expect(isNavItemActive(eventsItem, 'match-pickban', { eventSlug: '2v2-cup-2026', matchId: '42' })).toBe(false)
        })
    })

    describe('the cup event link', () => {
        it('is active on its event page', () => {
            expect(isNavItemActive(cupItem, 'event-detail', { eventSlug: '2v2-cup-2026' })).toBe(true)
        })

        it('stays active whichever event tab is open', () => {
            expect(isNavItemActive(cupItem, 'event-detail', { eventSlug: '2v2-cup-2026', eventTab: 'bracket' })).toBe(true)
        })

        it('is active on a cup match picks & bans page', () => {
            expect(isNavItemActive(cupItem, 'match-pickban', { eventSlug: '2v2-cup-2026', matchId: '42' })).toBe(true)
        })

        it('is active on a cup team page', () => {
            expect(isNavItemActive(cupItem, 'event-team', { eventSlug: '2v2-cup-2026', eventTeamId: 'team-1' })).toBe(true)
        })

        it('is inactive on a team page of another event', () => {
            expect(isNavItemActive(cupItem, 'event-team', { eventSlug: 'other-cup', eventTeamId: 'team-1' })).toBe(false)
        })

        it('is inactive on a different event page', () => {
            expect(isNavItemActive(cupItem, 'event-detail', { eventSlug: 'other-cup' })).toBe(false)
            expect(isNavItemActive(cupItem, 'match-pickban', { eventSlug: 'other-cup', matchId: '42' })).toBe(false)
        })

        it('is inactive on unrelated views', () => {
            expect(isNavItemActive(cupItem, 'home', {})).toBe(false)
            expect(isNavItemActive(cupItem, 'events', {})).toBe(false)
            expect(isNavItemActive(cupItem, 'cup-2v2-2026', {})).toBe(false)
        })
    })
})

describe('BASE_NAV_SECTIONS registry', () => {
    it('places the cup item directly after Achievements in Main', () => {
        const main = BASE_NAV_SECTIONS.find(section => section.title === 'Main')!
        const ids = main.items.map(item => item.id)
        const achievementsIndex = ids.indexOf('achievements')
        expect(ids[achievementsIndex + 1]).toBe('cup-2v2-2026')
    })

    it('lists the Map of the Day first under Leaderboards', () => {
        const leaderboards = BASE_NAV_SECTIONS.find(section => section.title === 'Leaderboards')!
        expect(leaderboards.items.map(item => item.label)).toEqual(['Map of the Day', 'Rush', 'Cap It All', 'World Records'])
    })

    it('makes the cup item an event link to the 2v2 World Cup 2026, live until 2026-11-22', () => {
        expect(cupItem.label).toBe('2v2 Cup')
        expect(cupItem.eventLink).toEqual({ slug: '2v2-cup-2026', fullName: '2v2 World Cup 2026', liveUntil: '2026-11-22' })
    })
})

describe('buildNavSections', () => {
    const itemIds = (sections: ReturnType<typeof buildNavSections>) => sections.flatMap(section => section.items).map(item => item.id)

    it('leaves the registry as it is without a featured year', () => {
        expect(buildNavSections(undefined, null)).toBe(BASE_NAV_SECTIONS)
        expect(itemIds(buildNavSections())).not.toContain('recap')
    })

    it('adds Recap at the end of Main while a year is featured', () => {
        const main = buildNavSections(undefined, 2026).find(section => section.title === 'Main')!
        expect(main.items.at(-1)).toMatchObject({ id: 'recap', label: 'Recap' })
        expect(itemIds(buildNavSections(undefined, 2026)).filter(id => id === 'recap')).toHaveLength(1)
    })

    it('never changes the registry the bottom tabs read', () => {
        buildNavSections(undefined, 2026)
        expect(itemIds(BASE_NAV_SECTIONS)).not.toContain('recap')
    })

    it('keeps the Staff section last for staff while a year is featured', () => {
        const sections = buildNavSections({ utbt_role: ROLE.ADMIN } as UserProfile, 2026)
        expect(sections.map(section => section.title)).toEqual(['Main', 'UTBT.net', 'Leaderboards', 'Staff'])
        expect(itemIds(sections)).toContain('recap')
    })

    it('opens the story from the sidebar', () => {
        const recap = buildNavSections(undefined, 2026).flatMap(section => section.items).find(item => item.id === 'recap')!
        expect(navItemDestination(recap)).toEqual({ view: 'recap', params: { source: 'sidebar' } })
        expect(isNavItemActive(recap, 'recap', {})).toBe(true)
    })
})

describe('navItemCaption', () => {
    const adminVisibleItems = buildNavSections({ utbt_role: ROLE.ADMIN } as UserProfile, 2026).flatMap(section => section.items)

    it('uses the short label when one is set', () => {
        expect(navItemCaption({ ...mapsItem, shortLabel: 'Map' })).toBe('Map')
    })

    it('falls back to the label without a short label', () => {
        expect(navItemCaption(mapsItem)).toBe('Maps')
    })

    it('captions World Records as Records', () => {
        const worldRecords = adminVisibleItems.find(item => item.id === 'world-records')!
        expect(navItemCaption(worldRecords)).toBe('Records')
    })

    it('captions Achievements as Awards, because its label overflows a rail tile', () => {
        const achievements = adminVisibleItems.find(item => item.id === 'achievements')!
        expect(navItemCaption(achievements)).toBe('Awards')
    })

    it('captions every other registry item with its label', () => {
        const others = adminVisibleItems.filter(item => item.id !== 'world-records' && item.id !== 'achievements')
        expect(others.map(navItemCaption)).toEqual(others.map(item => item.label))
    })

    it('captions the featured Recap item with its label', () => {
        const recap = adminVisibleItems.find(item => item.id === 'recap')!
        expect(navItemCaption(recap)).toBe('Recap')
    })

    it('gives every registry item a non-empty caption, including the Staff section\'s Admin and the featured Recap', () => {
        expect(adminVisibleItems.map(item => item.id)).toEqual(expect.arrayContaining(['admin', 'recap']))
        for (const item of adminVisibleItems) expect(navItemCaption(item).trim()).not.toBe('')
    })
})

describe('navItemDestination', () => {
    it('sends the cup event link to the event-detail view with its slug', () => {
        expect(navItemDestination(cupItem)).toEqual({ view: 'event-detail', params: { eventSlug: '2v2-cup-2026' } })
    })

    it('sends a plain item to its id with empty params', () => {
        expect(navItemDestination(mapsItem)).toEqual({ view: 'maps', params: {} })
    })
})

describe('eventSlugOfView', () => {
    it('gives the slug of an event detail page', () => {
        expect(eventSlugOfView('event-detail', { eventSlug: '2v2-cup-2026', eventTab: 'schedule' })).toBe('2v2-cup-2026')
    })

    it('gives the slug of a match picks & bans page', () => {
        expect(eventSlugOfView('match-pickban', { eventSlug: '2v2-cup-2026', matchId: '42' })).toBe('2v2-cup-2026')
    })

    it('gives the slug of an event team page', () => {
        expect(eventSlugOfView('event-team', { eventSlug: '2v2-cup-2026', eventTeamId: 'team-1' })).toBe('2v2-cup-2026')
    })

    it('gives nothing for a view that belongs to no event', () => {
        expect(eventSlugOfView('events', {})).toBeNull()
        expect(eventSlugOfView('maps-detail', { mapName: 'CTF-BT-Test', eventSlug: '2v2-cup-2026' })).toBeNull()
    })

    it('gives nothing for an event view without a slug', () => {
        expect(eventSlugOfView('event-detail', {})).toBeNull()
        expect(eventSlugOfView('match-pickban', { matchId: '42' })).toBeNull()
    })
})

describe('isEventLinkLive', () => {
    const cupLink = cupItem.eventLink!

    it('shows the Live tag the day before the live-until day', () => {
        expect(isEventLinkLive(cupLink, new Date(2026, 10, 21, 12, 0))).toBe(true)
    })

    it('shows the Live tag for the whole live-until day in local time', () => {
        expect(isEventLinkLive(cupLink, new Date(2026, 10, 22, 0, 0, 0))).toBe(true)
        expect(isEventLinkLive(cupLink, new Date(2026, 10, 22, 23, 59, 59))).toBe(true)
    })

    it('hides the Live tag from the first local moment of the day after', () => {
        expect(isEventLinkLive(cupLink, new Date(2026, 10, 23, 0, 0, 0))).toBe(false)
        expect(isEventLinkLive(cupLink, new Date(2026, 10, 23, 12, 0))).toBe(false)
    })

    it('keeps comparing whole days across month and year boundaries', () => {
        const link = { slug: 'winter-cup', fullName: 'Winter Cup', liveUntil: '2026-12-31' } as const
        expect(isEventLinkLive(link, new Date(2026, 8, 30))).toBe(true)
        expect(isEventLinkLive(link, new Date(2027, 0, 1))).toBe(false)
    })
})

describe('newSinceVisitBadge', () => {
    it('shows the count with its meaning', () => {
        expect(newSinceVisitBadge(2)).toEqual({ count: 2, live: false, details: ['2 new since your last visit'] })
    })

    it('shows nothing without new items', () => {
        expect(newSinceVisitBadge(0)).toBeNull()
        expect(newSinceVisitBadge(null)).toBeNull()
        expect(newSinceVisitBadge(undefined)).toBeNull()
    })
})

describe('attentionNavBadge', () => {
    const newEvents = { count: 3, live: false, details: ['3 new since your last visit'] }

    it('shows nothing when nothing is pending', () => {
        expect(attentionNavBadge()).toBeNull()
        expect(attentionNavBadge(attention())).toBeNull()
    })

    it('shows only the live dot for an open lobby', () => {
        expect(attentionNavBadge(attention({ pickBanOpen: true })))
            .toEqual({ count: null, live: true, details: ['Join your open Picks & Bans lobby'] })
    })

    it('counts to-dos next to the live dot', () => {
        expect(attentionNavBadge(attention({ offersToAnswer: 1, invitations: 1, pickBanOpen: true }))).toEqual({
            count: 2,
            live: true,
            details: ['Respond to a time offer for 1 match', 'Answer 1 team invitation', 'Join your open Picks & Bans lobby'],
        })
    })

    it('lets to-dos replace the fallback count', () => {
        expect(attentionNavBadge(attention({ matchesToSchedule: 1 }), newEvents))
            .toEqual({ count: 1, live: false, details: ['Propose a time for 1 match'] })
    })

    it('keeps the fallback count when there are no to-dos', () => {
        expect(attentionNavBadge(attention(), newEvents)).toEqual(newEvents)
        expect(attentionNavBadge(attention({ pickBanOpen: true }), newEvents)).toEqual({
            count: 3,
            live: true,
            details: ['Join your open Picks & Bans lobby', '3 new since your last visit'],
        })
    })
})

describe('resolveNavBadge', () => {
    it('shows an event view\'s count and detail lines for a pending to-do', () => {
        const map: EventAttentionMap = { [cupSlug]: attention({ matchesToSchedule: 1 }) }
        expect(resolveNavBadge({ view: 'event-detail', params: { eventSlug: cupSlug } }, map, attention(), {}))
            .toEqual({ count: 1, live: false, details: ['Propose a time for 1 match'] })
    })

    it('shows the live dot with no count for a lobby-only event', () => {
        const map: EventAttentionMap = { [cupSlug]: attention({ pickBanOpen: true }) }
        expect(resolveNavBadge({ view: 'event-detail', params: { eventSlug: cupSlug } }, map, attention(), {}))
            .toEqual({ count: null, live: true, details: ['Join your open Picks & Bans lobby'] })
    })

    it('also routes a match picks & bans page to its event\'s badge', () => {
        const map: EventAttentionMap = { [cupSlug]: attention({ pickBanOpen: true }) }
        expect(resolveNavBadge({ view: 'match-pickban', params: { eventSlug: cupSlug, matchId: '42' } }, map, attention(), {}))
            .toEqual({ count: null, live: true, details: ['Join your open Picks & Bans lobby'] })
    })

    it('shows no badge for an event view with nothing pending', () => {
        const map: EventAttentionMap = { 'other-cup': attention({ offersToAnswer: 2, pickBanOpen: true }) }
        expect(resolveNavBadge({ view: 'event-detail', params: { eventSlug: cupSlug } }, map, attention(), {})).toBeNull()
    })

    it('shows Events\' combined count and lines when there is attention', () => {
        const combined = attention({ offersToAnswer: 1, invitations: 1, pickBanOpen: true })
        expect(resolveNavBadge({ view: 'events', params: {} }, {}, combined, {})).toEqual({
            count: 2,
            live: true,
            details: ['Respond to a time offer for 1 match', 'Answer 1 team invitation', 'Join your open Picks & Bans lobby'],
        })
    })

    it('shows Events\' new-since-visit count when there is no attention', () => {
        expect(resolveNavBadge({ view: 'events', params: {} }, {}, attention(), { events: 3 }))
            .toEqual({ count: 3, live: false, details: ['3 new since your last visit'] })
    })

    it('keeps the new-since-visit count and adds the live dot when Events has a lobby but no to-dos', () => {
        expect(resolveNavBadge({ view: 'events', params: {} }, {}, attention({ pickBanOpen: true }), { events: 3 })).toEqual({
            count: 3,
            live: true,
            details: ['Join your open Picks & Bans lobby', '3 new since your last visit'],
        })
    })

    it('shows a plain badged view\'s new-since-visit badge', () => {
        expect(resolveNavBadge({ view: 'maps', params: {} }, {}, attention(), { maps: 2 }))
            .toEqual({ count: 2, live: false, details: ['2 new since your last visit'] })
    })

    it('produces no attention badges for an empty attention map', () => {
        expect(resolveNavBadge({ view: 'event-detail', params: { eventSlug: cupSlug } }, {}, attention(), {})).toBeNull()
        expect(resolveNavBadge({ view: 'events', params: {} }, {}, attention(), {})).toBeNull()
    })
})
