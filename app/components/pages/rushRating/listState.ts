import type { RushListState, RushRatingPageState } from './RushRatingPage.types'

export type RushListName = 'main' | 'rising'

export function listState(state: RushRatingPageState, list: RushListName): RushListState {
    return { ...state[list], pageSizePreference: state.pageSizePreference }
}

export function withListState(
    state: RushRatingPageState, list: RushListName, updater: (prev: RushListState) => RushListState,
): RushRatingPageState {
    const { pageSizePreference, ...place } = updater(listState(state, list))
    const next = { ...state, pageSizePreference, [list]: place }
    if (pageSizePreference === state.pageSizePreference) return next
    return { ...next, main: { ...next.main, currentPage: 1 }, rising: { ...next.rising, currentPage: 1 } }
}
