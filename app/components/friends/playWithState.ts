import { useSyncExternalStore } from 'react'
import type { PlayTarget } from '@/app/utils/playTogether'
import type { Server } from '@/app/utils/server-utils'

export interface PlayWithRequest {
    id: number
    target: PlayTarget
    servers: Server[] | null
    ask: boolean
}

export interface PlayWith {
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => PlayWithRequest | null
    open: (target: PlayTarget, servers?: Server[], options?: { ask?: boolean }) => void
    close: () => void
}

export function createPlayWith(): PlayWith {
    let request: PlayWithRequest | null = null
    let nextId = 1
    const listeners = new Set<() => void>()

    const set = (next: PlayWithRequest | null) => {
        if (next === request) return
        request = next
        for (const listener of listeners) listener()
    }

    return {
        subscribe(listener) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },
        getSnapshot: () => request,
        open: (target, servers, options) => set({ id: nextId++, target, servers: servers ?? null, ask: options?.ask === true }),
        close: () => set(null),
    }
}

export const playWith = createPlayWith()

export function usePlayWith(): PlayWithRequest | null {
    return useSyncExternalStore(playWith.subscribe, playWith.getSnapshot, playWith.getSnapshot)
}
