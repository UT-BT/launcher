import { describe, expect, it } from 'vitest'
import { pathToNav, viewToPath } from '@/app/components/navigation/routes'
import { boardFor, boardParams, DAILY_MAP_TABS, pastDayParams, tabFor, tabParams } from './tabs'

function thereAndBack(params: ReturnType<typeof tabParams>) {
    const [path, query = ''] = viewToPath('map-of-the-day', params).split('?')
    return pathToNav(path, query).params
}

describe('the Map of the Day tabs', () => {
    it('are Today, Leaderboards and Past Maps, with Today as the start', () => {
        expect(DAILY_MAP_TABS.map(tab => tab.label)).toEqual(['Today', 'Leaderboards', 'Past Maps'])
        expect(tabFor(undefined)).toBe('today')
        expect(tabFor('nonsense')).toBe('today')
        expect(tabFor('past')).toBe('past')
        expect(tabParams('today')).toEqual({})
    })

    it('open the streak unless the address names another board', () => {
        expect(boardFor(undefined)).toBe('streak')
        expect(boardFor('nonsense')).toBe('streak')
        expect(boardFor('total')).toBe('total')
    })

    it('survive the trip through the address', () => {
        const places = [
            ...DAILY_MAP_TABS.map(tab => tabParams(tab.id)),
            boardParams('streak'),
            boardParams('month'),
            boardParams('month', '2027-01'),
            boardParams('total'),
            pastDayParams('2027-02-02'),
        ]
        for (const params of places) expect(thereAndBack(params)).toEqual(params)
    })
})
