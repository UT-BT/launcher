import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { UnverifiedMark } from './UnverifiedMark'

describe('UnverifiedMark', () => {
    const shows = (place: number, verified: boolean, seconds: number, winningSeconds?: number) =>
        renderToStaticMarkup(<UnverifiedMark row={{ place, verified, cap_time_seconds: seconds }} winningSeconds={winningSeconds} />) !== ''

    it.each([
        [1, false, true],
        [1, true, false],
        [2, false, false],
        [14, false, false],
    ])('on place %i with verified %s shows: %s', (place, verified, shown) => {
        expect(shows(place, verified, 40)).toBe(shown)
    })

    it('shows behind the winner for a time that was not slower', () => {
        expect(shows(2, false, 43, 44)).toBe(true)
        expect(shows(3, false, 44, 44)).toBe(true)
        expect(shows(4, false, 44.5, 44)).toBe(false)
        expect(shows(1, true, 44, 44)).toBe(false)
    })
})
