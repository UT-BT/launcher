import { Link2, Play } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MapThumbnail } from '@/app/components/shared/MapThumbnail'
import { MapNavLink } from '@/app/components/shared/MapNavLink'
import { displayMapName } from '@/app/utils/format'
import {
    displayServerName, hasFreeSlot, serverGroupHasFreeSlot, serverGroupHeader, serverGroupSummary,
    type Server, type ServerGroupBlock, type ServerPlayer,
} from '@/app/utils/server-utils'
import { ServerPlayerList, playerCountColor } from './ServerPlayers'
import {
    FriendJoinButton, FriendJoinStatusLine, OwnOffHint, type FriendJoinControl,
} from '@/app/components/friends/FriendBits'
import type { SyncFriend } from '@/app/utils/syncMe'

export const SYNCED_GROUP = 'Synced group'
export const GROUP_JOIN_HINT = 'Joining any server in this group with a free slot puts you in the group.'
export const GROUP_FULL_LINE = 'Every server in this group is full. Join a free server of the same type, vote this map, then type'
export const GROUP_SYNC_COMMAND = '!sync join <name>'

export function SyncIcon({ className, label }: { className?: string; label?: string }) {
    if (!label) return <Link2 aria-hidden className={cn('size-3.5 shrink-0 text-accent-300', className)} />
    return (
        <span role="img" aria-label={label} className="inline-flex shrink-0">
            <Link2 aria-hidden className={cn('size-3.5 text-accent-300', className)} />
        </span>
    )
}

interface ServerGroupHeadingProps {
    group: ServerGroupBlock
    onMapSelect?: (mapName: string) => void
}

export function ServerGroupHeading({ group, onMapSelect }: ServerGroupHeadingProps) {
    const header = serverGroupHeader(group)
    const mapName = header.mapName
    return (
        <div className="flex min-w-0 items-center gap-3">
            <MapThumbnail mapName={mapName ?? group.mapName} className="w-12 h-12 rounded shadow-sm" />
            <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-1.5">
                    <SyncIcon label={mapName ? SYNCED_GROUP : undefined} />
                    {mapName && onMapSelect ? (
                        <MapNavLink
                            mapName={mapName}
                            onMapSelect={onMapSelect}
                            className="text-sm font-bold text-foreground truncate text-left hover:text-accent-300 hover:underline underline-offset-2 transition-colors cursor-pointer"
                        >
                            {displayMapName(mapName)}
                        </MapNavLink>
                    ) : (
                        <span className="text-sm font-bold text-foreground truncate">
                            {mapName ? displayMapName(mapName) : SYNCED_GROUP}
                        </span>
                    )}
                </div>
                <div className="text-xs text-muted-foreground" data-sync-group-summary>
                    {serverGroupSummary(header)}
                </div>
            </div>
        </div>
    )
}

const PANEL_LABEL = 'text-xs text-muted-foreground'

const playersOf = (group: ServerGroupBlock, spectators: boolean): ServerPlayer[] =>
    group.listed.flatMap(server => server.players.filter(player => player.is_spectator === spectators))

export function groupPlayerList(group: ServerGroupBlock) {
    const players = serverGroupHeader(group).players
    return (
        <ServerPlayerList
            players={playersOf(group, false)}
            count={String(players)}
            countColor={players > 0 ? 'text-emerald-400' : 'text-muted-foreground'}
        />
    )
}

export function groupSpectatorList(group: ServerGroupBlock) {
    return (
        <ServerPlayerList
            players={playersOf(group, true)}
            count={String(group.listed.reduce((sum, server) => sum + server.spectators, 0))}
            countColor="text-muted-foreground"
        />
    )
}

export function ServerGroupPlayers({ group }: { group: ServerGroupBlock }) {
    return (
        <div className="grid gap-4 sm:grid-cols-2">
            <section className="min-w-0 space-y-1">
                <h3 className={PANEL_LABEL}>Players</h3>
                {groupPlayerList(group)}
            </section>
            <section className="min-w-0 space-y-1">
                <h3 className={PANEL_LABEL}>Spectators</h3>
                {groupSpectatorList(group)}
            </section>
        </div>
    )
}

export interface GroupJoin {
    canJoin: (server: Server) => boolean
    onJoin: (server: Server) => void
}

export interface GroupFriendJoin {
    friends: ReadonlyMap<string, SyncFriend>
    control: FriendJoinControl
}

export function joinableGroupFriends(group: ServerGroupBlock, friends: ReadonlyMap<string, SyncFriend>): SyncFriend[] {
    const found = new Map<string, SyncFriend>()
    for (const server of group.listed) {
        for (const player of server.players) {
            const friend = friends.get(player.id)
            if (friend?.join && friend.playing) found.set(friend.id, friend)
        }
    }
    return [...found.values()].sort((a, b) => a.name.localeCompare(b.name))
}

function GroupFull({ group, friendJoin }: { group: ServerGroupBlock; friendJoin: GroupFriendJoin | null }) {
    const joinable = friendJoin ? joinableGroupFriends(group, friendJoin.friends) : []
    const joinableIds = new Set(joinable.map(friend => friend.id))
    const others = playersOf(group, false).concat(playersOf(group, true)).some(player => !joinableIds.has(player.id))
    const plain = (
        <p className="text-xs text-muted-foreground" data-sync-group-full>
            {GROUP_FULL_LINE} <code className="font-mono text-foreground">{GROUP_SYNC_COMMAND}</code>.
        </p>
    )
    if (!friendJoin || joinable.length === 0) return plain
    return (
        <div className="space-y-2" data-sync-group-friends>
            <div className="flex flex-wrap items-center gap-1.5">
                {joinable.map(friend => <FriendJoinButton key={friend.id} friend={friend} control={friendJoin.control} named />)}
            </div>
            {friendJoin.control.ownOff && <OwnOffHint />}
            {joinableIds.has(friendJoin.control.status?.friendId ?? '') && <FriendJoinStatusLine control={friendJoin.control} />}
            {others && plain}
        </div>
    )
}

export function ServerGroupServers({ group, join, friendJoin = null }: {
    group: ServerGroupBlock
    join: GroupJoin | null
    friendJoin?: GroupFriendJoin | null
}) {
    const free = serverGroupHasFreeSlot(group)
    return (
        <section className="min-w-0 max-w-2xl space-y-2">
            <h3 className={PANEL_LABEL}>Linked servers</h3>
            <ul className="space-y-1">
                {group.listed.map(server => {
                    const name = displayServerName(server)
                    return (
                        <li key={server.id} className="flex min-w-0 items-center gap-2">
                            <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-semibold text-foreground">{name}</div>
                                <div className="truncate text-xs text-muted-foreground">{displayMapName(server.map_name)}</div>
                            </div>
                            <span className={cn('shrink-0 text-xs font-bold tabular-nums', playerCountColor(server))}>
                                {server.player_count}/{server.max_players}
                            </span>
                            {join && hasFreeSlot(server) && (
                                <button
                                    type="button"
                                    aria-label={`Join ${name}`}
                                    onClick={() => join.onJoin(server)}
                                    disabled={!join.canJoin(server)}
                                    className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1 touch:h-11 rounded-md text-xs font-medium border border-accent-500/30 bg-accent-500/10 text-accent-300 hover:bg-accent-500/25 hover:text-accent-100 hover:border-accent-500/50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                    <Play className="size-3 fill-current" />
                                    Join
                                </button>
                            )}
                        </li>
                    )
                })}
            </ul>
            {free ? (
                <p className="text-xs text-muted-foreground">{GROUP_JOIN_HINT}</p>
            ) : (
                <GroupFull group={group} friendJoin={friendJoin} />
            )}
        </section>
    )
}

export function ServerGroupDetail({ group, join, friendJoin = null }: {
    group: ServerGroupBlock
    join: GroupJoin | null
    friendJoin?: GroupFriendJoin | null
}) {
    return (
        <div className="space-y-4">
            <ServerGroupPlayers group={group} />
            <ServerGroupServers group={group} join={join} friendJoin={friendJoin} />
        </div>
    )
}
