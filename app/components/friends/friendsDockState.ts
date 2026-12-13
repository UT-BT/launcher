import { useSyncExternalStore } from 'react'

export type FriendsDockTab = 'friends' | 'requests' | 'blocked'

export interface FriendsDockState {
    open: boolean
    tab: FriendsDockTab
}

export interface FriendsDock {
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => FriendsDockState
    open: (tab?: FriendsDockTab) => void
    close: () => void
    toggle: () => void
    selectTab: (tab: FriendsDockTab) => void
}

export function createFriendsDock(): FriendsDock {
    let state: FriendsDockState = { open: false, tab: 'friends' }
    const listeners = new Set<() => void>()

    const set = (next: FriendsDockState) => {
        if (next.open === state.open && next.tab === state.tab) return
        state = next
        for (const listener of listeners) listener()
    }

    return {
        subscribe(listener) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
        getSnapshot: () => state,
        open: tab => set({ open: true, tab: tab ?? state.tab }),
        close: () => set({ ...state, open: false }),
        toggle: () => set({ ...state, open: !state.open }),
        selectTab: tab => set({ ...state, tab }),
    }
}

export const friendsDock = createFriendsDock()

export function useFriendsDock(): FriendsDockState {
    return useSyncExternalStore(friendsDock.subscribe, friendsDock.getSnapshot, friendsDock.getSnapshot)
}

export function openFriendsSettings() {
    friendsDock.close()
    window.dispatchEvent(new CustomEvent('open-settings', { detail: { section: 'launcher-friends' } }))
}
