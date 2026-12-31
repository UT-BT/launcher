import { describe, expect, it } from 'vitest'
import { listState, withListState } from './listState'
import { DEFAULT_RUSH_RATING_STATE, type RushRatingPageState } from './RushRatingPage.types'

const STATE: RushRatingPageState = { pageSizePreference: 25, search: 'alpha', pages: { main: 3, rising: 2 } }

describe('two lists on one page', () => {
    it('gives each list its own page, and both the same search and number of rows', () => {
        expect(listState(STATE, 'main')).toEqual({ search: 'alpha', currentPage: 3, pageSizePreference: 25 })
        expect(listState(STATE, 'rising')).toEqual({ search: 'alpha', currentPage: 2, pageSizePreference: 25 })
    })

    it('pages one list without moving the other', () => {
        expect(withListState(STATE, 'rising', prev => ({ ...prev, currentPage: 5 }))).toEqual({ ...STATE, pages: { main: 3, rising: 5 } })
    })

    it('starts both lists at page 1 when the search or the number of rows changes', () => {
        const start = { main: 1, rising: 1 }
        expect(withListState(STATE, 'main', prev => ({ ...prev, search: 'bravo', currentPage: 1 }))).toEqual({ ...STATE, search: 'bravo', pages: start })
        expect(withListState(STATE, 'main', prev => ({ ...prev, pageSizePreference: 50, currentPage: 1 }))).toEqual({ ...STATE, pageSizePreference: 50, pages: start })
    })

    it('starts without a search on page 1', () => {
        expect(listState(DEFAULT_RUSH_RATING_STATE, 'rising')).toEqual({ search: '', currentPage: 1, pageSizePreference: 'auto' })
    })
})
