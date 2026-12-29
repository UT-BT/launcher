import { describe, expect, it } from 'vitest'
import { elapsedShare, timeLeft } from './raceClock'

const ENDS_AT = '2027-02-01T00:00:00Z'

function left(now: string) {
    return timeLeft(ENDS_AT, Date.parse(now))
}

describe('timeLeft', () => {
    it.each([
        ['2027-01-15T06:00:00Z', '16 days'],
        ['2027-01-25T00:00:00Z', '7 days'],
        ['2027-01-29T20:00:00Z', '2 d 4 h'],
        ['2027-01-31T00:00:00Z', '1 day'],
        ['2027-01-31T20:30:00Z', '3 h 30 min'],
        ['2027-01-31T23:48:00Z', '12 min'],
        ['2027-01-31T23:59:50Z', '1 min'],
    ])('at %s says %s', (now, expected) => {
        expect(left(now)).toBe(expected)
    })

    it('says nothing once the end has passed or when the end is unknown', () => {
        expect(left(ENDS_AT)).toBeNull()
        expect(left('2027-02-03T00:00:00Z')).toBeNull()
        expect(timeLeft('', Date.parse(ENDS_AT))).toBeNull()
    })
})

describe('elapsedShare', () => {
    const share = (now: string) => elapsedShare('2027-01-01T00:00:00Z', '2027-01-11T00:00:00Z', Date.parse(now))

    it('grows from nothing at the start to all at the end', () => {
        expect(share('2027-01-01T00:00:00Z')).toBe(0)
        expect(share('2027-01-04T00:00:00Z')).toBeCloseTo(0.3)
        expect(share('2027-01-11T00:00:00Z')).toBe(1)
    })

    it('stays within the period', () => {
        expect(share('2026-12-01T00:00:00Z')).toBe(0)
        expect(share('2027-03-01T00:00:00Z')).toBe(1)
    })

    it('is nothing for a period without a length', () => {
        expect(elapsedShare(ENDS_AT, ENDS_AT, Date.parse(ENDS_AT))).toBe(0)
        expect(elapsedShare('', '', Date.parse(ENDS_AT))).toBe(0)
    })
})
