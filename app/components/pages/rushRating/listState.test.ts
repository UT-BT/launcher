import { describe, expect, it } from 'vitest'
import { listState, withListState } from './listState'
import { DEFAULT_RUSH_RATING_STATE, type RushRatingPageState } from './RushRatingPage.types'

const STATE: RushRatingPageState = {
    pageSizePreference: 25,
    main: { search: 'alpha', currentPage: 3 },
    rising: { search: '', currentPage: 2 },
}

describe('two lists on one page', () => {
    it('gives each list its own search and page, and one number of rows', () => {
        expect(listState(STATE, 'main')).toEqual({ search: 'alpha', currentPage: 3, pageSizePreference: 25 })
        expect(listState(STATE, 'rising')).toEqual({ search: '', currentPage: 2, pageSizePreference: 25 })
    })

    it('searches and pages one list without moving the other', () => {
        const next = withListState(STATE, 'rising', prev => ({ ...prev, search: 'bravo', currentPage: 1 }))
        expect(next).toEqual({ ...STATE, rising: { search: 'bravo', currentPage: 1 } })
    })

    it('starts both lists at page 1 when the number of rows changes', () => {
        const next = withListState(STATE, 'main', prev => ({ ...prev, pageSizePreference: 50, currentPage: 1 }))
        expect(next).toEqual({ pageSizePreference: 50, main: { search: 'alpha', currentPage: 1 }, rising: { search: '', currentPage: 1 } })
    })

    it('starts without a search on page 1', () => {
        expect(listState(DEFAULT_RUSH_RATING_STATE, 'rising')).toEqual({ search: '', currentPage: 1, pageSizePreference: 'auto' })
    })
})
