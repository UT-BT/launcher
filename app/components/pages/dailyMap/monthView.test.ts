import { describe, expect, it } from 'vitest'
import { FIRST_MONTH, isMonth, monthSteps } from './monthView'

describe('isMonth', () => {
    it('takes a month since the first one', () => {
        expect(isMonth(FIRST_MONTH)).toBe(true)
        expect(isMonth('2027-02')).toBe(true)
        for (const month of ['2027-13', '2027-2', '2027', 'soon', '2026-11', '']) expect(isMonth(month)).toBe(false)
    })
})

describe('monthSteps', () => {
    it('steps back from the running month and never past it', () => {
        expect(monthSteps('2027-02', '2027-02')).toEqual({ earlier: { month: '2027-01' }, later: null })
    })

    it('steps forward to the running month by its bare address', () => {
        expect(monthSteps('2027-01', '2027-03')).toEqual({ earlier: { month: '2026-12' }, later: { month: '2027-02' } })
        expect(monthSteps('2027-02', '2027-03').later).toEqual({ month: undefined })
    })

    it('stops at the first month', () => {
        expect(monthSteps(FIRST_MONTH, '2027-02').earlier).toBeNull()
    })

    it('offers no later month while the running one is unknown', () => {
        expect(monthSteps('2027-01', null).later).toBeNull()
    })
})
