import { describe, expect, it } from 'vitest'
import { profileRecapYears } from './profileRecap'

describe('profileRecapYears', () => {
    it('lists the years newest first', () => {
        expect(profileRecapYears([2023, 2026, 2024])).toEqual([2026, 2024, 2023])
    })

    it('drops repeats and anything that is not a year', () => {
        expect(profileRecapYears([2025, 2025, Number.NaN, 2025.5, 0])).toEqual([2025])
    })

    it('is empty for an empty, missing or malformed list', () => {
        expect(profileRecapYears([])).toEqual([])
        expect(profileRecapYears(undefined)).toEqual([])
        expect(profileRecapYears({ 2026: true })).toEqual([])
        expect(profileRecapYears(['2026'])).toEqual([])
    })
})
