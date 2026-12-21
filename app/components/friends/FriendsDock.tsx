import { lazy, Suspense, useEffect, useRef, type CSSProperties } from 'react'
import { Users } from 'lucide-react'
import { Modal } from '@/app/components/ui/modal'
import { LazyModalGate } from '@/app/components/shared/LazyModalGate'
import { capabilities } from '@/app/platform'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { useNavigation, type NavParams } from '@/app/components/navigation/NavigationContext'
import { useDeviceEnvironment } from '@/app/device/useDeviceEnvironment'
import type { DeviceEnvironment } from '@/app/device/deviceEnvironment'
import { useOnlineHeartbeat } from '@/app/hooks/useOnlineHeartbeat'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import { dockCounts } from '@/app/utils/friendRelations'
import { SYNC_ME_IDLE_REFRESH_MS } from '@/app/utils/syncMeStore'
import type { InstallationStatus } from '@/app/utils/playTogether'
import { friendsDock, useFriendsDock } from './friendsDockState'
import { usePlayWith } from './playWithState'

const FriendsDockPanel = lazy(() => import('./FriendsDockPanel'))
const PlayWithModal = lazy(() => import('./PlayWithModal'))

const EDGE_GAP = '1rem'

export const DOCK_POSITION: CSSProperties = {
    right: `calc(var(--safe-area-right, 0px) + ${EDGE_GAP})`,
    bottom: `calc(max(var(--tab-bar-offset, 0px), var(--safe-area-bottom, 0px)) + ${EDGE_GAP})`,
}

export const CARD_HEIGHT = `min(36rem, calc(100dvh - var(--window-titlebar-height, 0px) - var(--tab-bar-offset, 0px) - 2 * ${EDGE_GAP}))`

function usesSheet(environment: DeviceEnvironment): boolean {
    return environment.touch || environment.belowLg
}

function withoutDockParam(params: NavParams): NavParams {
    const rest = { ...params }
    delete rest.friendsDock
    return rest
}

export function pillLabel(playing: number, received: number): string {
    const requests = received === 0 ? '' : `, ${received} ${received === 1 ? 'request' : 'requests'}`
    return `Friends, ${playing} playing${requests}`
}

function PanelLoading() {
    return (
        <div className="space-y-2 p-4 animate-pulse" aria-busy="true">
            <div className="h-9 rounded-lg bg-hairline/5" />
            <div className="h-9 rounded-lg bg-hairline/5" />
            <div className="h-24 rounded-lg bg-hairline/5" />
        </div>
    )
}

function useOpenFromOldLink() {
    const { entry, replaceParams } = useNavigation()
    useEffect(() => {
        if (!entry.params.friendsDock) return
        friendsDock.open('friends')
        replaceParams(withoutDockParam(entry.params))
    }, [entry.params, replaceParams])
}

function useCloseSheetOnNavigation(sheet: boolean) {
    const { entry } = useNavigation()
    const seen = useRef(entry.id)
    useEffect(() => {
        if (seen.current === entry.id) return
        seen.current = entry.id
        if (sheet) friendsDock.close()
    }, [entry.id, sheet])
}

export function FriendsDock({ accessToken, selfId, installationStatus }: {
    accessToken: string
    selfId: string | null
    installationStatus?: InstallationStatus
}) {
    const sync = useSyncMe(accessToken, { refreshMs: SYNC_ME_IDLE_REFRESH_MS })
    useOnlineHeartbeat(accessToken)
    const playRequest = usePlayWith()
    const { open } = useFriendsDock()
    const sheet = useDeviceEnvironment(usesSheet)
    const pillRef = useRef<HTMLButtonElement>(null)
    const cardRef = useRef<HTMLDivElement>(null)
    useOpenFromOldLink()
    useCloseSheetOnNavigation(sheet)

    const counts = dockCounts(sync.data)
    const cardOpen = open && !sheet

    useEffect(() => {
        if (cardOpen) cardRef.current?.focus({ preventScroll: true })
    }, [cardOpen])

    const collapse = () => {
        friendsDock.close()
        requestAnimationFrame(() => pillRef.current?.focus({ preventScroll: true }))
    }

    const panel = (
        <Suspense fallback={<PanelLoading />}>
            <FriendsDockPanel
                accessToken={accessToken}
                selfId={selfId}
                sheet={sheet}
                installationStatus={installationStatus}
                onCollapse={collapse}
            />
        </Suspense>
    )

    return (
        <>
            {!cardOpen && (
                <button
                    ref={pillRef}
                    type="button"
                    aria-label={pillLabel(counts.playing, counts.received)}
                    aria-expanded={open}
                    aria-haspopup="dialog"
                    data-friends-pill
                    onClick={() => friendsDock.open()}
                    style={DOCK_POSITION}
                    className="fixed z-30 flex h-11 items-center gap-2 rounded-full border border-hairline/10 bg-card py-1 pl-1.5 pr-3 text-sm shadow-xl shadow-black/30 transition-colors hover:border-hairline/20 cursor-pointer"
                >
                    {counts.avatars.length > 0 ? (
                        <span className="flex -space-x-2" aria-hidden>
                            {counts.avatars.map(friend => (
                                <span key={friend.id} className="rounded-full ring-2 ring-card">
                                    <PlayerInfo userId={friend.id} alias={friend.name} size="sm" presentation="avatar" interactive={false} />
                                </span>
                            ))}
                        </span>
                    ) : (
                        <span className="flex size-8 items-center justify-center rounded-full bg-accent-500/15 text-accent-300" aria-hidden>
                            <Users className="size-4" />
                        </span>
                    )}
                    <span className="flex flex-col items-start leading-tight" aria-hidden>
                        <span className="font-semibold text-foreground">Friends</span>
                        <span className="text-[11px] text-muted-foreground tabular-nums" data-pill-playing>{counts.playing} playing</span>
                    </span>
                    {counts.received > 0 && (
                        <span
                            aria-hidden
                            data-pill-badge
                            className="ml-0.5 min-w-5 rounded-full bg-red-500 px-1.5 text-center text-[11px] font-bold leading-5 text-white tabular-nums"
                        >
                            {counts.received}
                        </span>
                    )}
                </button>
            )}
            {cardOpen && (
                <div
                    ref={cardRef}
                    role="dialog"
                    aria-label="Friends"
                    tabIndex={-1}
                    data-friends-card
                    onKeyDown={event => {
                        if (event.key !== 'Escape' || event.defaultPrevented) return
                        event.preventDefault()
                        collapse()
                    }}
                    style={{ ...DOCK_POSITION, height: CARD_HEIGHT }}
                    className="fixed z-30 flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-hairline/10 bg-card shadow-2xl shadow-black/40 outline-none"
                >
                    {panel}
                </div>
            )}
            {sheet && (
                <Modal
                    isOpen={open}
                    onClose={() => friendsDock.close()}
                    title="Friends"
                    footer={null}
                    className="sm:max-w-md"
                >
                    {panel}
                </Modal>
            )}
            {capabilities.game && (
                <LazyModalGate open={playRequest !== null}>
                    <PlayWithModal accessToken={accessToken} selfId={selfId} />
                </LazyModalGate>
            )}
        </>
    )
}

export default FriendsDock
