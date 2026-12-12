import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LogIn } from 'lucide-react'
import { Button } from '@/app/components/ui/button'
import { ErrorModal } from '@/app/components/ErrorModal'
import { requestLogin } from '@/app/components/shared/AuthRequiredModal'
import { useRegisterPageRefresh } from '@/app/components/navigation/PageRefreshContext'
import { useNavScrollRestore } from '@/app/components/navigation/useNavScrollRestore'
import { ErrorBanner } from '@/app/components/pages/teams/teamsShared'
import type { ServerBrowserCaches } from '@/app/components/pages/ServerBrowserPage.types'
import { WhoCanJoinYou } from '@/app/components/friends/WhoCanJoinYou'
import {
    AddedYouSection, BlockedSection, FriendsSection, type ListActions, type SectionKey,
} from '@/app/components/friends/FriendsLists'
import type { FriendJoinControl } from '@/app/components/friends/FriendBits'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import { useFriendJoin } from '@/app/hooks/useFriendJoin'
import { capabilities, fetchGatewayServers } from '@/app/platform'
import { createPoller } from '@/app/utils/poller'
import { SYNC_ME_REFRESH_MS } from '@/app/utils/syncMeStore'
import { SYNC_MODE_OFF, saveSyncMode, type SyncMe, type SyncMode } from '@/app/utils/syncMe'
import type { Server } from '@/app/utils/server-utils'
import type { UserProfile } from '@/app/utils/api'

export const SIGNED_OUT_LINE = 'Sign in to see your Friends, who added you, who you blocked and who can join you.'

type InstallationStatus = 'valid' | 'no-install' | 'unsupported' | null

interface FriendsPageProps {
    userProfile?: UserProfile
    installationStatus?: InstallationStatus
    servers: ServerBrowserCaches
    onServersChange: (updater: (prev: ServerBrowserCaches) => ServerBrowserCaches) => void
}

export function withKnownPings(next: Server[], previous: readonly Server[]): Server[] {
    const pings = new Map(previous.flatMap(server => server.ping === undefined ? [] : [[server.ip, server.ping] as const]))
    return next.map(server => server.ping === undefined && pings.has(server.ip) ? { ...server, ping: pings.get(server.ip) } : server)
}

function useLiveServerList(enabled: boolean, onServersChange: FriendsPageProps['onServersChange']) {
    const poller = useRef<ReturnType<typeof createPoller> | null>(null)
    useEffect(() => {
        if (!enabled) return undefined
        const next = createPoller({
            poll: async () => {
                const servers = await fetchGatewayServers()
                onServersChange(prev => ({ servers: withKnownPings(servers, prev.servers), lastRefreshIso: new Date().toISOString() }))
            },
            intervalMs: () => SYNC_ME_REFRESH_MS,
        })
        next.start()
        poller.current = next
        return () => {
            next.stop()
            if (poller.current === next) poller.current = null
        }
    }, [enabled, onServersChange])
    return poller
}

export interface FriendsContentProps {
    accessToken: string | null
    selfId: string | null
    data: SyncMe | null
    loaded: boolean
    error: string | null
    servers: readonly Server[]
    join: FriendJoinControl | null
    savingMode: boolean
    sectionErrors: Partial<Record<SectionKey | 'mode', string>>
    actions: ListActions
    onModeChange: (mode: SyncMode) => void
}

export function FriendsContent({
    accessToken, selfId, data, loaded, error, servers, join, savingMode, sectionErrors, actions, onModeChange,
}: FriendsContentProps) {
    const excludeIds = useMemo(
        () => new Set([...(data?.friends.map(friend => friend.id) ?? []), ...(selfId ? [selfId] : [])]),
        [data, selfId],
    )

    if (!accessToken) {
        return (
            <div className="bg-card/30 border border-hairline/5 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4" data-friends-signed-out>
                <p className="text-sm text-muted-foreground max-w-xl">{SIGNED_OUT_LINE}</p>
                <Button className="touch:min-h-11" onClick={() => requestLogin({ feature: 'manage your Friends' })}>
                    <LogIn className="size-4" />
                    Continue with Discord
                </Button>
            </div>
        )
    }

    if (!data) {
        if (loaded) return <ErrorBanner message={error} />
        return (
            <div className="space-y-4" aria-busy="true">
                <div className="h-28 rounded-xl bg-hairline/5 animate-pulse" />
                <div className="h-64 rounded-xl bg-hairline/5 animate-pulse" />
            </div>
        )
    }

    return (
        <div className="space-y-4">
            {error && <div role="alert"><ErrorBanner message={error} /></div>}
            <WhoCanJoinYou mode={data.mode} saving={savingMode} error={sectionErrors.mode ?? null} onChange={onModeChange} />
            <div className="grid gap-4 lg:grid-cols-3 items-start">
                <div className="lg:col-span-2 min-w-0">
                    <FriendsSection
                        accessToken={accessToken}
                        friends={data.friends}
                        maxList={data.max_list}
                        excludeIds={excludeIds}
                        servers={servers}
                        join={join}
                        error={sectionErrors.friends ?? null}
                        actions={actions}
                    />
                </div>
                <div className="space-y-4 min-w-0">
                    <AddedYouSection people={data.added_you} error={sectionErrors.added ?? null} actions={actions} />
                    <BlockedSection people={data.blocked} error={sectionErrors.blocked ?? null} actions={actions} />
                </div>
            </div>
        </div>
    )
}

export function FriendsPage({ userProfile, installationStatus, servers, onServersChange }: FriendsPageProps) {
    const accessToken = userProfile?.accessToken || null
    const selfId = userProfile?.id != null ? String(userProfile.id) : null
    const sync = useSyncMe(accessToken, { live: true })
    const serverPoller = useLiveServerList(Boolean(accessToken), onServersChange)
    const friendJoin = useFriendJoin(servers.servers)
    const [busy, setBusy] = useState<string | null>(null)
    const [savingMode, setSavingMode] = useState(false)
    const [sectionErrors, setSectionErrors] = useState<Partial<Record<SectionKey | 'mode', string>>>({})

    const { write } = sync
    const act = useCallback((key: string, section: SectionKey | 'mode', call: (token: string) => Promise<SyncMe>) => {
        setBusy(key)
        setSectionErrors(prev => ({ ...prev, [section]: undefined }))
        void write(call).then(message => {
            setBusy(current => current === key ? null : current)
            if (message) setSectionErrors(prev => ({ ...prev, [section]: message }))
        })
    }, [write])

    const onModeChange = useCallback((mode: SyncMode) => {
        setSavingMode(true)
        setSectionErrors(prev => ({ ...prev, mode: undefined }))
        void write(token => saveSyncMode(token, mode)).then(message => {
            setSavingMode(false)
            if (message) setSectionErrors(prev => ({ ...prev, mode: message }))
        })
    }, [write])

    const join: FriendJoinControl | null = capabilities.game && sync.data
        ? {
            ownOff: sync.data.mode === SYNC_MODE_OFF,
            ready: installationStatus === 'valid',
            pending: friendJoin.pending,
            status: friendJoin.status,
            onJoin: friend => void friendJoin.joinFriend(friend),
        }
        : null

    const { refresh } = sync
    const onRefresh = useCallback(() => {
        void refresh()
        void serverPoller.current?.refresh()
    }, [refresh, serverPoller])

    useRegisterPageRefresh(accessToken ? { onRefresh, refreshing: !sync.loaded } : null)
    useNavScrollRestore(!accessToken || sync.loaded)

    return (
        <div className="space-y-4 flex flex-col">
            <h1 className="text-2xl font-bold text-foreground leading-tight">Friends</h1>
            <FriendsContent
                accessToken={accessToken}
                selfId={selfId}
                data={sync.data}
                loaded={sync.loaded}
                error={sync.error}
                servers={servers.servers}
                join={join}
                savingMode={savingMode}
                sectionErrors={sectionErrors}
                actions={{ busy, act }}
                onModeChange={onModeChange}
            />
            <ErrorModal
                isOpen={friendJoin.notice !== null}
                onClose={friendJoin.clearNotice}
                title={friendJoin.notice?.title}
                message={friendJoin.notice?.message ?? ''}
            />
        </div>
    )
}
