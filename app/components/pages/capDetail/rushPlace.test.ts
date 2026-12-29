import { describe, expect, it } from 'vitest'
import { rushPlaceText } from './rushPlace'

const placed = (place: number, players: number) => rushPlaceText({ place, players, place_points: 63.1 })

describe('rush place of a cap', () => {
    it('names the points and the place among certified rushers', () => {
        expect(placed(2, 20)).toBe('63 points, 2nd of 20 certified rushers')
    })

    it('writes every ordinal and separates thousands', () => {
        expect(placed(1, 20)).toContain('1st of')
        expect(placed(3, 20)).toContain('3rd of')
        expect(placed(4, 20)).toContain('4th of')
        expect(placed(11, 20)).toContain('11th of')
        expect(placed(22, 40)).toContain('22nd of')
        expect(placed(1112, 1200)).toContain('1,112th of 1,200 ')
    })

    it('has one certified rusher on a map nobody else has capped', () => {
        expect(placed(1, 1)).toBe('63 points, 1st of 1 certified rusher')
    })
})
