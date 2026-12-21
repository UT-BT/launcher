import { useEffect } from 'react'
import { IS_WEB } from '@/app/platform'
import { createPoller, documentVisibility, type PollerEnvironment } from '@/app/utils/poller'
import { markOffline, markOnline } from '@/app/utils/syncMe'

export const ONLINE_HEARTBEAT_MS = 60_000

export interface PresenceEnvironment extends PollerEnvironment {
    onPageHide: (listener: () => void) => () => void
}

export const pagePresence: PresenceEnvironment = {
    ...documentVisibility,
    onPageHide: listener => {
        if (typeof window === 'undefined') return () => undefined
        window.addEventListener('pagehide', listener)
        return () => window.removeEventListener('pagehide', listener)
    },
}

export interface OnlineHeartbeatOptions {
    desktop: boolean
    beat?: (token: string, signal: AbortSignal) => Promise<unknown>
    leave?: (token: string) => Promise<unknown>
    environment?: PresenceEnvironment
}

export interface OnlineHeartbeat {
    attach: (token: string | null | undefined) => () => void
}

const nothingToDetach = () => undefined

export function createOnlineHeartbeat({
    desktop,
    beat = markOnline,
    leave = markOffline,
    environment = pagePresence,
}: OnlineHeartbeatOptions): OnlineHeartbeat {
    let current: { stop: () => void } | null = null
    let pendingLeave: ReturnType<typeof setTimeout> | null = null

    const leaveQuietly = (token: string) => {
        void leave(token).catch(() => undefined)
    }

    const cancelPendingLeave = () => {
        if (pendingLeave === null) return
        clearTimeout(pendingLeave)
        pendingLeave = null
    }

    return {
        attach(token) {
            if (!desktop || !token) return nothingToDetach
            cancelPendingLeave()
            current?.stop()
            const poller = createPoller({
                poll: async signal => {
                    await beat(token, signal)
                },
                intervalMs: () => ONLINE_HEARTBEAT_MS,
                alwaysPoll: true,
                environment,
            })
            const stopWatchingPageHide = environment.onPageHide(() => leaveQuietly(token))
            const mine = {
                stop: () => {
                    poller.stop()
                    stopWatchingPageHide()
                },
            }
            current = mine
            poller.start()
            return () => {
                if (current !== mine) return
                current = null
                mine.stop()
                cancelPendingLeave()
                pendingLeave = setTimeout(() => {
                    pendingLeave = null
                    leaveQuietly(token)
                }, 0)
            }
        },
    }
}

export const onlineHeartbeat = createOnlineHeartbeat({ desktop: !IS_WEB })

export function useOnlineHeartbeat(accessToken: string | null | undefined): void {
    useEffect(() => onlineHeartbeat.attach(accessToken), [accessToken])
}
