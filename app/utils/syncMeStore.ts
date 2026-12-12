import { createPoller, type Poller, type PollerEnvironment } from '@/app/utils/poller'
import { isAbortError } from '@/app/utils/api'
import { fetchSyncMe, syncMeErrorMessage, type SyncMe } from '@/app/utils/syncMe'

export const SYNC_ME_REFRESH_MS = 30_000

export interface SyncMeState {
    token: string | null
    data: SyncMe | null
    loaded: boolean
    error: string | null
}

export interface SyncMeStoreOptions {
    read?: (token: string, signal: AbortSignal) => Promise<SyncMe>
    intervalMs?: number
    environment?: PollerEnvironment
}

export interface SyncMeStore {
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => SyncMeState
    attach: (token: string, live: boolean) => () => void
    refresh: (token: string) => Promise<void>
    write: (token: string, call: (token: string) => Promise<SyncMe>) => Promise<string | null>
}

interface LiveRead {
    token: string
    count: number
    poller: Poller
}

export function createSyncMeStore({
    read = fetchSyncMe,
    intervalMs = SYNC_ME_REFRESH_MS,
    environment,
}: SyncMeStoreOptions = {}): SyncMeStore {
    let state: SyncMeState = { token: null, data: null, loaded: false, error: null }
    let version = 0
    let live: LiveRead | null = null
    let single: { token: string; promise: Promise<void> } | null = null
    const listeners = new Set<() => void>()

    const emit = (next: SyncMeState) => {
        state = next
        for (const listener of listeners) listener()
    }

    const own = (token: string) => {
        if (state.token === token) return
        version += 1
        emit({ token, data: null, loaded: false, error: null })
    }

    const readInto = async (token: string, signal: AbortSignal) => {
        const started = version
        const current = () => !signal.aborted && state.token === token && version === started
        try {
            const data = await read(token, signal)
            if (current()) emit({ token, data, loaded: true, error: null })
        } catch (error) {
            if (isAbortError(error) || !current()) return
            emit({ ...state, loaded: true, error: syncMeErrorMessage(error) })
            throw error
        }
    }

    const load = (token: string): Promise<void> => {
        if (single?.token === token) return single.promise
        const promise = readInto(token, new AbortController().signal)
            .catch(() => undefined)
            .finally(() => {
                if (single?.promise === promise) single = null
            })
        single = { token, promise }
        return promise
    }

    const startLive = (token: string): LiveRead => {
        if (live && live.token !== token) {
            live.poller.stop()
            live = null
        }
        if (!live) {
            const poller = createPoller({ poll: signal => readInto(token, signal), intervalMs: () => intervalMs, environment })
            live = { token, count: 0, poller }
            poller.start()
        }
        live.count += 1
        return live
    }

    return {
        subscribe(listener) {
            listeners.add(listener)
            return () => {
                listeners.delete(listener)
            }
        },

        getSnapshot: () => state,

        attach(token, isLive) {
            own(token)
            if (!isLive) {
                if (live?.token !== token) void load(token)
                return () => undefined
            }
            const mine = startLive(token)
            let attached = true
            return () => {
                if (!attached) return
                attached = false
                mine.count -= 1
                if (mine.count > 0) return
                mine.poller.stop()
                if (live === mine) live = null
            }
        },

        refresh(token) {
            own(token)
            if (live?.token === token) return live.poller.refresh()
            return load(token)
        },

        async write(token, call) {
            try {
                const data = await call(token)
                if (state.token === token) {
                    version += 1
                    emit({ token, data, loaded: true, error: null })
                }
                return null
            } catch (error) {
                return syncMeErrorMessage(error)
            }
        },
    }
}

export const syncMeStore = createSyncMeStore()
