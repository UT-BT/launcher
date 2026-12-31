import type { RushListState, RushRatingPageState } from './RushRatingPage.types'

export type RushListName = 'main' | 'rising'

export function listState({ pages, ...shared }: RushRatingPageState, list: RushListName): RushListState {
    return { ...shared, currentPage: pages[list] }
}

export function withListState(
    state: RushRatingPageState, list: RushListName, updater: (prev: RushListState) => RushListState,
): RushRatingPageState {
    const { currentPage, ...shared } = updater(listState(state, list))
    const sameRows = shared.search === state.search && shared.pageSizePreference === state.pageSizePreference
    return { ...shared, pages: sameRows ? { ...state.pages, [list]: currentPage } : { main: 1, rising: 1 } }
}
