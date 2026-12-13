import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { SYNC_ME_MESSAGES, type SyncMe } from '@/app/utils/syncMe'
import { syncMeStore } from '@/app/utils/syncMeStore'

export interface SyncMeView {
    data: SyncMe | null
    loaded: boolean
    error: string | null
    refresh: () => Promise<void>
    write: (call: (token: string) => Promise<SyncMe>) => Promise<string | null>
}

export function useSyncMe(accessToken: string | null | undefined, options: { refreshMs?: number } = {}): SyncMeView {
    const refreshMs = options.refreshMs ?? null
    const state = useSyncExternalStore(syncMeStore.subscribe, syncMeStore.getSnapshot, syncMeStore.getSnapshot)

    useEffect(() => {
        if (!accessToken) return undefined
        return syncMeStore.attach(accessToken, refreshMs)
    }, [accessToken, refreshMs])

    const refresh = useCallback(
        () => accessToken ? syncMeStore.refresh(accessToken) : Promise.resolve(),
        [accessToken],
    )
    const write = useCallback(
        (call: (token: string) => Promise<SyncMe>) =>
            accessToken ? syncMeStore.write(accessToken, call) : Promise.resolve<string | null>(SYNC_ME_MESSAGES.signedOut),
        [accessToken],
    )

    const mine = Boolean(accessToken) && state.token === accessToken
    return {
        data: mine ? state.data : null,
        loaded: mine && state.loaded,
        error: mine ? state.error : null,
        refresh,
        write,
    }
}
