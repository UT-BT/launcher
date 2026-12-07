import { describe, expect, it } from 'vitest'
import { recapStatusFixture } from '@/app/utils/fixtures/recapFixtures'
import { recapEntryCopy, recapEntryTarget } from './recapEntryCopy'

describe('recapEntryCopy', () => {
    it('speaks to a signed-in player who has a recap for the year', () => {
        const copy = recapEntryCopy(recapStatusFixture('status-featured'), 2026)
        expect(copy.title).toBe('Your 2026 UTBT Recap is here')
        expect(copy.open).toBe('Open Your Recap')
    })

    it('uses the community wording for a player without a recap for the year', () => {
        const status = { ...recapStatusFixture('status-featured'), me: { years: [2025], hidden: false, time_zone: null } }
        const copy = recapEntryCopy(status, 2026)
        expect(copy.title).toBe('UTBT Recap 2026 is here')
        expect(copy.open).toBe('Open the Recap')
    })

    it('uses the community wording for a visitor', () => {
        expect(recapEntryCopy({ ...recapStatusFixture('status-featured'), me: null }, 2026).title).toBe('UTBT Recap 2026 is here')
        expect(recapEntryCopy(null, 2026).title).toBe('UTBT Recap 2026 is here')
    })

    it('keeps the year in every line', () => {
        for (const copy of [recapEntryCopy(recapStatusFixture('status-featured'), 2026), recapEntryCopy(null, 2026)]) {
            expect(copy.title).toContain('2026')
            expect(copy.line).toContain('2026')
        }
    })
})

describe('recapEntryTarget', () => {
    it('opens the story chooser, like the sidebar, and names the entry point it came from', () => {
        expect(recapEntryTarget('banner')).toEqual({ view: 'recap', params: { source: 'banner' } })
        expect(recapEntryTarget('popup')).toEqual({ view: 'recap', params: { source: 'popup' } })
    })
})
