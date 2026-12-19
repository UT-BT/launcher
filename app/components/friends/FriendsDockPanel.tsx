import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { Ban, Check, ChevronDown, MoreHorizontal, Settings, Undo2, UserMinus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/app/components/ui/dropdown-menu'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { Tooltip } from '@/app/components/ui/tooltip'
import { capabilities } from '@/app/platform'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import type { PlayerListRow } from '@/app/utils/api'
import { displayMapName } from '@/app/utils/format'
import { dockCounts, friendRelation, splitFriends } from '@/app/utils/friendRelations'
import { gameDisabledReason, type InstallationStatus } from '@/app/utils/playTogether'
import { SYNC_ME_OPEN_REFRESH_MS } from '@/app/utils/syncMeStore'
import {
    SYNC_MODE_OFF, SYNC_PRIVACY, addFriend, blockPlayer, removeFriend, unblockPlayer, type SyncFriend, type SyncMe, type SyncPerson,
} from '@/app/utils/syncMe'
import { ConfirmLine, FRIEND_BUTTON, FRIEND_BUTTON_ACCENT, FRIEND_BUTTON_QUIET, blockQuestion } from './FriendBits'
import { FriendPlayButtons, OwnOffHint, type FriendPlay } from './FriendPlayButtons'
import { FriendSearch } from './FriendSearch'
import { playWith } from './playWithState'
import { spectateServerById } from './playWithGame'
import { friendsDock, openFriendsSettings, useFriendsDock, type FriendsDockTab } from './friendsDockState'

export const DOCK_LINES = {
    noFriends: "No friends yet. Add one by name, or from a player's profile.",
    noneReceived: 'No requests right now.',
    noneSent: "You haven't sent any requests.",
    noneBlocked: "You haven't blocked anyone.",
    receivedNote: "They aren't told if you decline or block.",
    sentWaiting: 'Waiting for them to accept',
    inLauncher: 'In the launcher',
    blockedNote: "A blocked player isn't told.",
} as const

export function dockSummary(data: SyncMe | null): string {
    const counts = dockCounts(data)
    return [
        counts.playing > 0 ? `${counts.playing} playing` : null,
        counts.online > 0 ? `${counts.online} online` : null,
        `${counts.friends} ${counts.friends === 1 ? 'friend' : 'friends'}`,
    ].filter(Boolean).join(' · ')
}

type Write = (id: string, tab: FriendsDockTab | 'add', call: (token: string) => Promise<SyncMe>) => void

const SECTION_LABEL = 'px-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground'

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
    return (
        <section className="space-y-1.5">
            <h3 className={SECTION_LABEL}>{title}</h3>
            {note && <p className="px-1 text-xs text-muted-foreground">{note}</p>}
            {children}
        </section>
    )
}

function Empty({ children }: { children: ReactNode }) {
    return <p className="px-1 py-1 text-sm text-muted-foreground">{children}</p>
}

function PersonRow({ person, line, actions, below }: { person: SyncPerson; line?: string; actions?: ReactNode; below?: ReactNode }) {
    return (
        <li className="rounded-lg px-1.5 py-1.5 hover:bg-hairline/5" data-person={person.id}>
            <div className="flex min-w-0 items-center gap-2">
                <div className="min-w-0 flex-1">
                    <PlayerInfo userId={person.id} alias={person.name} size="sm" className="touch:min-h-11" />
                    {line && <p className="truncate pl-8 text-xs text-muted-foreground" data-person-line>{line}</p>}
                </div>
                {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
            </div>
            {below}
        </li>
    )
}

function friendLine(friend: SyncFriend): string | undefined {
    if (friend.playing) return displayMapName(friend.playing.map_name)
    return friend.online ? DOCK_LINES.inLauncher : undefined
}

function FriendRow({ friend, busy, write, play, joinable = false }: {
    friend: SyncFriend
    busy: boolean
    write: Write
    play: FriendPlay | null
    joinable?: boolean
}) {
    const [confirming, setConfirming] = useState<'remove' | 'block' | null>(null)
    return (
        <PersonRow
            person={friend}
            line={friendLine(friend)}
            actions={(
                <>
                    {play && <FriendPlayButtons friend={friend} play={play} busy={busy} joinable={joinable} />}
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                aria-label={`More actions for ${friend.name}`}
                                className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET, 'border-transparent bg-transparent px-2')}
                            >
                                <MoreHorizontal className="size-4" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem
                                onClick={() => setConfirming('remove')}
                                className="text-muted-foreground focus:text-foreground focus:bg-hairline/10 cursor-pointer touch:min-h-11"
                            >
                                <UserMinus className="mr-2 size-4" />
                                <span>Remove friend</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={() => setConfirming('block')}
                                className="text-muted-foreground focus:text-foreground focus:bg-hairline/10 cursor-pointer touch:min-h-11"
                            >
                                <Ban className="mr-2 size-4" />
                                <span>Block</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </>
            )}
            below={confirming && (
                <ConfirmLine
                    text={confirming === 'remove' ? `Remove ${friend.name} from Friends?` : blockQuestion(friend.name)}
                    confirm={confirming === 'remove' ? 'Remove' : 'Block'}
                    busy={busy}
                    onCancel={() => setConfirming(null)}
                    onConfirm={() => confirming === 'remove'
                        ? write(friend.id, 'friends', token => removeFriend(token, friend.id))
                        : write(friend.id, 'friends', token => blockPlayer(token, friend.id))}
                />
            )}
        />
    )
}

export function FriendsTab({ data, busy, write, play }: { data: SyncMe; busy: ReadonlySet<string>; write: Write; play: FriendPlay | null }) {
    if (data.friends.length === 0) return <Empty>{DOCK_LINES.noFriends}</Empty>
    const { playing, online, offline } = splitFriends(data.friends)
    const joinable = new Set(data.joinable.map(entry => entry.id))
    return (
        <div className="space-y-3">
            {playing.length > 0 && (
                <Section title="Playing now">
                    {play?.ownOff && <OwnOffHint className="px-1" />}
                    <ul aria-label="Playing now">
                        {playing.map(friend => (
                            <FriendRow
                                key={friend.id}
                                friend={friend}
                                busy={busy.has(friend.id)}
                                write={write}
                                play={play}
                                joinable={joinable.has(friend.id)}
                            />
                        ))}
                    </ul>
                </Section>
            )}
            {online.length > 0 && (
                <Section title="Online">
                    <ul aria-label="Online">{online.map(friend => <FriendRow key={friend.id} friend={friend} busy={busy.has(friend.id)} write={write} play={null} />)}</ul>
                </Section>
            )}
            {offline.length > 0 && (
                <Section title="Offline">
                    <ul aria-label="Offline">{offline.map(friend => <FriendRow key={friend.id} friend={friend} busy={busy.has(friend.id)} write={write} play={null} />)}</ul>
                </Section>
            )}
        </div>
    )
}

function RequestsTab({ data, busy, write }: { data: SyncMe; busy: ReadonlySet<string>; write: Write }) {
    const { received, sent } = data.requests
    return (
        <div className="space-y-3">
            <Section title="Received" note={received.length > 0 ? DOCK_LINES.receivedNote : undefined}>
                {received.length === 0 ? <Empty>{DOCK_LINES.noneReceived}</Empty> : (
                    <ul aria-label="Received">
                        {received.map(person => {
                            const pending = busy.has(person.id)
                            return (
                                <PersonRow
                                    key={person.id}
                                    person={person}
                                    actions={(
                                        <>
                                            <button
                                                type="button"
                                                aria-label={`Accept ${person.name}`}
                                                disabled={pending}
                                                onClick={() => write(person.id, 'requests', token => addFriend(token, person.id))}
                                                className={cn(FRIEND_BUTTON, FRIEND_BUTTON_ACCENT, 'px-2')}
                                            >
                                                <Check className="size-3.5" />
                                                <span className="max-[380px]:sr-only">Accept</span>
                                            </button>
                                            <button
                                                type="button"
                                                aria-label={`Decline ${person.name}`}
                                                disabled={pending}
                                                onClick={() => write(person.id, 'requests', token => removeFriend(token, person.id))}
                                                className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET, 'px-2')}
                                            >
                                                <X className="size-3.5" />
                                                <span className="max-[380px]:sr-only">Decline</span>
                                            </button>
                                            <button
                                                type="button"
                                                aria-label={`Block ${person.name}`}
                                                disabled={pending}
                                                onClick={() => write(person.id, 'requests', token => blockPlayer(token, person.id))}
                                                className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET, 'px-2')}
                                            >
                                                <Ban className="size-3.5" />
                                                <span className="max-[380px]:sr-only">Block</span>
                                            </button>
                                        </>
                                    )}
                                />
                            )
                        })}
                    </ul>
                )}
            </Section>
            <Section title="Sent">
                {sent.length === 0 ? <Empty>{DOCK_LINES.noneSent}</Empty> : (
                    <ul aria-label="Sent">
                        {sent.map(person => (
                            <PersonRow
                                key={person.id}
                                person={person}
                                line={DOCK_LINES.sentWaiting}
                                actions={(
                                    <button
                                        type="button"
                                        aria-label={`Cancel the request to ${person.name}`}
                                        disabled={busy.has(person.id)}
                                        onClick={() => write(person.id, 'requests', token => removeFriend(token, person.id))}
                                        className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET)}
                                    >
                                        Cancel
                                    </button>
                                )}
                            />
                        ))}
                    </ul>
                )}
            </Section>
        </div>
    )
}

function BlockedTab({ data, busy, write, search }: { data: SyncMe; busy: ReadonlySet<string>; write: Write; search: ReactNode }) {
    return (
        <div className="space-y-3">
            {search}
            <Section title="Blocked" note={DOCK_LINES.blockedNote}>
                {data.blocked.length === 0 ? <Empty>{DOCK_LINES.noneBlocked}</Empty> : (
                    <ul aria-label="Blocked">
                        {data.blocked.map(person => (
                            <PersonRow
                                key={person.id}
                                person={person}
                                actions={(
                                    <button
                                        type="button"
                                        aria-label={`Unblock ${person.name}`}
                                        disabled={busy.has(person.id)}
                                        onClick={() => write(person.id, 'blocked', token => unblockPlayer(token, person.id))}
                                        className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET)}
                                    >
                                        <Undo2 className="size-3.5" />
                                        Unblock
                                    </button>
                                )}
                            />
                        ))}
                    </ul>
                )}
            </Section>
        </div>
    )
}

const TABS: readonly { id: FriendsDockTab; label: string }[] = [
    { id: 'friends', label: 'Friends' },
    { id: 'requests', label: 'Requests' },
    { id: 'blocked', label: 'Blocked' },
]

function DockTabs({ tab, received, onSelect }: { tab: FriendsDockTab; received: number; onSelect: (tab: FriendsDockTab) => void }) {
    const move = (event: KeyboardEvent<HTMLDivElement>) => {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
        if (step === 0) return
        event.preventDefault()
        const index = TABS.findIndex(entry => entry.id === tab)
        const next = TABS[(index + step + TABS.length) % TABS.length]
        onSelect(next.id)
        event.currentTarget.querySelector<HTMLButtonElement>(`[data-dock-tab="${next.id}"]`)?.focus()
    }
    return (
        <div role="tablist" aria-label="Friends lists" onKeyDown={move} className="grid grid-cols-3 gap-1 rounded-lg bg-hairline/5 p-1">
            {TABS.map(entry => {
                const selected = entry.id === tab
                return (
                    <button
                        key={entry.id}
                        type="button"
                        role="tab"
                        id={`friends-dock-tab-${entry.id}`}
                        aria-selected={selected}
                        aria-controls="friends-dock-panel"
                        tabIndex={selected ? 0 : -1}
                        data-dock-tab={entry.id}
                        onClick={() => onSelect(entry.id)}
                        className={cn(
                            'inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer touch:min-h-11',
                            selected ? 'bg-accent-500/20 text-accent-200' : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        {entry.label}
                        {entry.id === 'requests' && received > 0 && (
                            <>
                                <span aria-hidden className="rounded-full bg-red-500 px-1.5 text-[10px] font-bold leading-4 text-white tabular-nums">
                                    {received}
                                </span>
                                <span className="sr-only">, {received} received</span>
                            </>
                        )}
                    </button>
                )
            })}
        </div>
    )
}

interface FriendsDockPanelProps {
    accessToken: string
    selfId: string | null
    sheet: boolean
    installationStatus?: InstallationStatus
    onCollapse: () => void
}

export function FriendsDockPanel({ accessToken, selfId, sheet, installationStatus, onCollapse }: FriendsDockPanelProps) {
    const sync = useSyncMe(accessToken, { refreshMs: SYNC_ME_OPEN_REFRESH_MS })
    const { tab } = useFriendsDock()
    const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set())
    const [errors, setErrors] = useState<Partial<Record<FriendsDockTab | 'add', string>>>({})
    const data = sync.data

    const write: Write = (id, where, call) => {
        setBusy(prev => new Set(prev).add(id))
        setErrors(prev => ({ ...prev, [where]: undefined }))
        void sync.write(call).then(message => {
            setBusy(prev => {
                const next = new Set(prev)
                next.delete(id)
                return next
            })
            if (message) setErrors(prev => ({ ...prev, [where]: message }))
        })
    }

    const play: FriendPlay | null = capabilities.game ? {
        disabledReason: gameDisabledReason(installationStatus),
        ownOff: data?.mode === SYNC_MODE_OFF,
        onPlay: target => {
            if (sheet) friendsDock.close()
            playWith.open(target)
        },
        onWatch: friend => {
            if (!friend.playing) return
            setBusy(prev => new Set(prev).add(friend.id))
            setErrors(prev => ({ ...prev, friends: undefined }))
            void spectateServerById(friend.playing.server_id).then(message => {
                setBusy(prev => {
                    const next = new Set(prev)
                    next.delete(friend.id)
                    return next
                })
                if (message) setErrors(prev => ({ ...prev, friends: message }))
            })
        },
    } : null

    const relationOf = (id: string) => data ? friendRelation(data, id) : 'none'
    const searchFor = (where: FriendsDockTab | 'add') => ({
        accessToken,
        selfId,
        relationOf,
        busyIds: busy,
        onBlock: (player: PlayerListRow) => write(String(player.id), where, token => blockPlayer(token, String(player.id))),
        onUnblock: (player: PlayerListRow) => write(String(player.id), where, token => unblockPlayer(token, String(player.id))),
    })

    const received = data?.requests.received.length ?? 0
    const tabError = errors[tab]

    return (
        <div className="flex h-full min-h-0 flex-col" data-friends-dock-panel>
            <div className={cn('flex items-center gap-2', sheet ? 'pb-3' : 'border-b border-hairline/10 px-4 py-3')}>
                <div className="min-w-0 flex-1">
                    {!sheet && <h2 className="text-base font-bold leading-tight text-foreground">Friends</h2>}
                    <p className="text-xs text-muted-foreground tabular-nums" data-dock-summary>{dockSummary(data)}</p>
                </div>
                <Tooltip content={SYNC_PRIVACY} side="bottom">
                    <button
                        type="button"
                        aria-label={SYNC_PRIVACY}
                        onClick={openFriendsSettings}
                        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-hairline/10 hover:text-foreground cursor-pointer touch:size-11"
                    >
                        <Settings className="size-4" />
                    </button>
                </Tooltip>
                {!sheet && (
                    <button
                        type="button"
                        aria-label="Collapse Friends"
                        onClick={onCollapse}
                        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-hairline/10 hover:text-foreground cursor-pointer touch:size-11"
                    >
                        <ChevronDown className="size-4" />
                    </button>
                )}
            </div>
            <div className={cn('space-y-3', sheet ? 'pb-3' : 'px-4 pt-3 pb-2')}>
                <FriendSearch
                    {...searchFor('add')}
                    purpose="add"
                    onAdd={player => write(String(player.id), 'add', token => addFriend(token, String(player.id)))}
                />
                {errors.add && <p role="alert" className="text-xs text-red-300">{errors.add}</p>}
                <DockTabs tab={tab} received={received} onSelect={friendsDock.selectTab} />
            </div>
            <div
                role="tabpanel"
                id="friends-dock-panel"
                aria-labelledby={`friends-dock-tab-${tab}`}
                className={cn('space-y-2', sheet ? 'pb-2' : 'min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3')}
            >
                {sync.error && <p role="alert" className="px-1 text-xs text-red-300">{sync.error}</p>}
                {tabError && <p role="alert" className="px-1 text-xs text-red-300">{tabError}</p>}
                {!data ? (
                    sync.loaded ? null : (
                        <div className="space-y-2 animate-pulse" aria-busy="true">
                            <div className="h-9 rounded-lg bg-hairline/5" />
                            <div className="h-9 rounded-lg bg-hairline/5" />
                            <div className="h-9 rounded-lg bg-hairline/5" />
                        </div>
                    )
                ) : tab === 'friends' ? (
                    <FriendsTab data={data} busy={busy} write={write} play={play} />
                ) : tab === 'requests' ? (
                    <RequestsTab data={data} busy={busy} write={write} />
                ) : (
                    <BlockedTab data={data} busy={busy} write={write} search={<FriendSearch {...searchFor('blocked')} purpose="block" />} />
                )}
            </div>
        </div>
    )
}

export default FriendsDockPanel
