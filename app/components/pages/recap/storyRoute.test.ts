import { describe, expect, it } from 'vitest'
import { recapStatusFixture } from '@/app/utils/fixtures/recapFixtures'
import { newestLiveYear, resolveStoryTarget } from './storyRoute'

const ME = '900000000010000001'
const OTHER = '900000000010000007'
const live = recapStatusFixture('status-live')
const anonymous = { ...live, me: null }

describe('resolveStoryTarget', () => {
    it('waits while the status is loading', () => {
        expect(resolveStoryTarget({ view: 'recap' }, null, false, ME)).toEqual({ kind: 'wait' })
    })

    it('closes to Home when nothing is live', () => {
        expect(resolveStoryTarget({ view: 'recap' }, null, true, ME)).toEqual({ kind: 'home' })
        expect(resolveStoryTarget({ view: 'recap-year', year: 2026 }, { ...live, live: false }, true, ME)).toEqual({ kind: 'home' })
        expect(resolveStoryTarget({ view: 'recap' }, { ...live, years: [] }, true, ME)).toEqual({ kind: 'home' })
    })

    it('closes to Home for a year that is not live', () => {
        expect(resolveStoryTarget({ view: 'recap-year', year: 2019 }, live, true, ME)).toEqual({ kind: 'home' })
        expect(resolveStoryTarget({ view: 'recap-player', year: 2019, playerId: OTHER }, live, true, ME)).toEqual({ kind: 'home' })
        expect(resolveStoryTarget({ view: 'recap-year' }, live, true, ME)).toEqual({ kind: 'home' })
    })

    it('offers the choice between your own and the community story for the bare path, signed in or not', () => {
        expect(resolveStoryTarget({ view: 'recap' }, live, true, ME)).toEqual({ kind: 'choose', year: 2026 })
        expect(resolveStoryTarget({ view: 'recap' }, anonymous, true, null)).toEqual({ kind: 'choose', year: 2026 })
    })

    it('opens the community story when asked for it, even with a recap of your own', () => {
        expect(resolveStoryTarget({ view: 'recap-year', year: 2023, community: true }, live, true, ME)).toEqual({ kind: 'community', year: 2023 })
    })

    it('opens your own recap for a year you have, and the community story otherwise', () => {
        expect(resolveStoryTarget({ view: 'recap-year', year: 2023 }, live, true, ME)).toEqual({ kind: 'player', year: 2023, playerId: ME })
        expect(resolveStoryTarget({ view: 'recap-year', year: 2022 }, live, true, ME)).toEqual({ kind: 'community', year: 2022 })
        expect(resolveStoryTarget({ view: 'recap-year', year: 2023 }, anonymous, true, null)).toEqual({ kind: 'community', year: 2023 })
    })

    it('opens the linked player for a player path', () => {
        expect(resolveStoryTarget({ view: 'recap-player', year: 2025, playerId: OTHER }, anonymous, true, null))
            .toEqual({ kind: 'player', year: 2025, playerId: OTHER })
    })

    it('treats a player path without an id like its year', () => {
        expect(resolveStoryTarget({ view: 'recap-player', year: 2025 }, live, true, ME)).toEqual({ kind: 'player', year: 2025, playerId: ME })
        expect(resolveStoryTarget({ view: 'recap-player', year: 2025 }, anonymous, true, null)).toEqual({ kind: 'community', year: 2025 })
    })
})

describe('newestLiveYear', () => {
    it('is the largest live year, or none', () => {
        expect(newestLiveYear({ ...live, years: [2024, 2026, 2022] })).toBe(2026)
        expect(newestLiveYear({ ...live, years: [] })).toBeNull()
        expect(newestLiveYear(null)).toBeNull()
    })
})
