import type { ReactNode } from 'react'
import { Eye, Lock, Play, UserCheck, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/app/components/ui/tooltip'
import { FavoriteStar } from '@/app/components/shared/FavoriteStar'
import { MapNavLink } from '@/app/components/shared/MapNavLink'
import { MapThumbnail } from '@/app/components/shared/MapThumbnail'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { displayMapName } from '@/app/utils/format'
import { PLAY_LABELS, PLAY_LINES } from '@/app/utils/playTogether'
import {
    displayServerName, hasFreeSlot, isOccupied, isOneSlotServer, knownPing, regionFlagUrl, serverFullName, serverLabel,
    serverSyncGroup, serverTypeLabel, spectatorsOf, type Server, type ServerPlayer,
} from '@/app/utils/server-utils'
import { SpectatorList, WatchingCount } from './SpectatorList'

export const FRIEND = 'Friend'
export const FREE = 'Free'
export const PASSWORD_REQUIRED = 'Password required'

export function FriendIcon() {
    return (
        <Tooltip content={FRIEND} side="top">
            <span role="img" aria-label={FRIEND} className="inline-flex shrink-0" data-friend-icon>
                <UserCheck aria-hidden className="size-3.5 text-accent-300" />
            </span>
        </Tooltip>
    )
}

export function ServerThumbnail({ server, className }: { server: Server; className?: string }) {
    return (
        <MapThumbnail
            mapName={server.map_name}
            alt=""
            className={cn('size-10 rounded-md', className)}
        />
    )
}

export function MapName({ server, onMapSelect }: { server: Server; onMapSelect?: (mapName: string) => void }) {
    const name = displayMapName(server.map_name)
    const classes = 'block min-w-0 truncate text-left text-sm font-semibold text-foreground'
    if (!onMapSelect) return <span className={classes} title={server.map_name}>{name}</span>
    return (
        <MapNavLink
            mapName={server.map_name}
            onMapSelect={onMapSelect}
            title={server.map_name}
            className={cn(classes, 'max-w-full hover:text-accent-300 hover:underline underline-offset-2 transition-colors cursor-pointer')}
        >
            {name}
        </MapNavLink>
    )
}

export function PasswordLock({ server, withText }: { server: Server; withText: boolean }) {
    if (server.password_protected !== true) return null
    if (withText) return (
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-amber-300">
            <Lock aria-hidden className="size-3.5" />
            {PASSWORD_REQUIRED}
        </span>
    )
    return (
        <Tooltip content={PASSWORD_REQUIRED} side="top">
            <span role="img" aria-label={PASSWORD_REQUIRED} className="inline-flex shrink-0">
                <Lock aria-hidden className="size-3.5 text-amber-300" />
            </span>
        </Tooltip>
    )
}

export function TypeLabel({ server }: { server: Server }) {
    const label = serverTypeLabel(server)
    if (!label) return null
    return (
        <span className="shrink-0 rounded border border-hairline/10 bg-hairline/5 px-1 text-[10px] font-semibold uppercase leading-4 tracking-wide text-muted-foreground" data-server-type>
            {label}
        </span>
    )
}

export function ServerFlag({ server }: { server: Server }) {
    const flag = regionFlagUrl(server.region)
    if (!flag) {
        return (
            <span className="truncate text-sm font-semibold tabular-nums text-foreground" title={displayServerName(server)} data-server-label>
                {serverLabel(server)}
            </span>
        )
    }
    const name = serverFullName(server)
    return (
        <Tooltip content={name} side="top">
            <span role="img" aria-label={name} className="inline-flex shrink-0 cursor-default touch:min-h-11 items-center" data-server-flag>
                <img
                    src={flag}
                    alt=""
                    width={24}
                    height={16}
                    loading="lazy"
                    decoding="async"
                    className="h-4 w-6 rounded-[2px] border border-hairline/10 object-cover"
                />
            </span>
        </Tooltip>
    )
}

export function ServerName({ server, touch }: { server: Server; touch: boolean }) {
    return (
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <ServerFlag server={server} />
            <TypeLabel server={server} />
            <PasswordLock server={server} withText={touch} />
        </span>
    )
}

const playersOf = (server: Server, friendIds: ReadonlySet<string> | null): ServerPlayer[] =>
    server.players
        .filter(player => !player.is_spectator)
        .sort((a, b) => {
            const friend = Number(friendIds?.has(b.id) ?? false) - Number(friendIds?.has(a.id) ?? false)
            return friend !== 0 ? friend : (a.alias ?? a.name).localeCompare(b.alias ?? b.name)
        })

export function PlayerCell({ server, friendIds }: { server: Server; friendIds: ReadonlySet<string> | null }) {
    const players = playersOf(server, friendIds)
    const first = players[0]
    const more = Math.max(server.player_count, players.length) - (first ? 1 : 0)
    const multi = !isOneSlotServer(server)
    if (!first && !isOccupied(server)) {
        return (
            <span className="inline-flex items-center gap-2">
                <span className="text-sm font-semibold text-emerald-400" data-server-free>{FREE}</span>
                {multi && <SlotCount server={server} />}
            </span>
        )
    }
    return (
        <span className="flex min-w-0 items-center gap-1.5" data-server-player>
            {first && friendIds?.has(first.id) && <FriendIcon />}
            {first && (
                <PlayerInfo userId={first.id} alias={first.alias ?? first.name} title={first.active_title} size="sm" className="min-w-0" />
            )}
            {more > 0 && <span className="shrink-0 text-xs font-semibold text-muted-foreground">+{more}</span>}
            {multi && <SlotCount server={server} />}
        </span>
    )
}

function SlotCount({ server }: { server: Server }) {
    return (
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {server.player_count}/{server.max_players}
        </span>
    )
}

export function WatchingCell({ server }: { server: Server }) {
    if (server.spectators <= 0) return null
    const spectators = spectatorsOf(server)
    if (spectators.length === 0) return <WatchingCount count={server.spectators} />
    return <SpectatorList count={server.spectators} spectators={spectators} />
}

const PING_BARS = 3

const pingLevel = (ping: number): { bars: number; color: string } =>
    ping < 80 ? { bars: 3, color: 'text-emerald-400' } :
        ping < 150 ? { bars: 2, color: 'text-yellow-400' } :
            { bars: 1, color: 'text-red-400' }

export function PingCell({ server }: { server: Server }) {
    const ping = knownPing(server)
    const level = ping === null ? { bars: 0, color: 'text-muted-foreground' } : pingLevel(ping)
    const text = ping !== null ? `${ping} ms` : server.ping === undefined ? '…' : '—'
    return (
        <span className={cn('inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums', level.color)}>
            <span aria-hidden className="inline-flex h-3 items-end gap-px">
                {Array.from({ length: PING_BARS }, (_, i) => (
                    <span
                        key={i}
                        className={cn('w-[3px] rounded-sm bg-current', i >= level.bars && 'opacity-25')}
                        style={{ height: `${(i + 1) * 4}px` }}
                    />
                ))}
            </span>
            {text}
        </span>
    )
}

export interface RowJoin {
    disabledReason: string | null
    onPlay: (server: Server) => void
    onWatch: (server: Server) => void
}

export interface RowTogether {
    disabledReason: string | null
    onOpen: () => void
    label?: string
    tooltip?: string
}

export const PLAY_TOGETHER = PLAY_LABELS.together

const ROW_BUTTON =
    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-2 py-1 touch:min-h-11 rounded-md text-xs font-medium border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'

export function RowButton({ label, tooltip, disabled, onClick, icon, accent }: {
    label: string
    tooltip: string
    disabled: boolean
    onClick: () => void
    icon: ReactNode
    accent: boolean
}) {
    return (
        <Tooltip content={tooltip} side="top">
            <span className="inline-flex">
                <button
                    type="button"
                    onClick={onClick}
                    disabled={disabled}
                    className={cn(
                        ROW_BUTTON,
                        accent
                            ? 'border-accent-500/30 bg-accent-500/10 text-accent-300 hover:bg-accent-500/25 hover:text-accent-100 hover:border-accent-500/50'
                            : 'border-hairline/10 bg-hairline/5 text-muted-foreground hover:bg-hairline/10 hover:text-foreground hover:border-hairline/20',
                    )}
                >
                    {icon}
                    {label}
                </button>
            </span>
        </Tooltip>
    )
}

export function PlayTogetherButton({ together }: { together: RowTogether }) {
    return (
        <RowButton
            label={together.label ?? PLAY_TOGETHER}
            tooltip={together.disabledReason ?? together.tooltip ?? PLAY_LINES.together}
            disabled={together.disabledReason !== null}
            onClick={together.onOpen}
            icon={<Users aria-hidden className="size-3" />}
            accent
        />
    )
}

export function ServerRowActions({ server, join: offered, together = null, favorite }: {
    server: Server
    join: RowJoin | null
    together?: RowTogether | null
    favorite: { isFavorited: boolean; onToggle: () => void }
}) {
    const join = serverSyncGroup(server) === null ? offered : null
    const free = hasFreeSlot(server)
    const occupied = isOccupied(server)
    const disabled = join?.disabledReason ?? null
    return (
        <div className="flex flex-wrap items-center justify-end gap-1" data-server-actions>
            {join && free && (
                <RowButton
                    label="Play"
                    tooltip={disabled ?? 'Play on this server'}
                    disabled={disabled !== null}
                    onClick={() => join.onPlay(server)}
                    icon={<Play aria-hidden className="size-3 fill-current" />}
                    accent
                />
            )}
            {join && occupied && together && <PlayTogetherButton together={together} />}
            {join && occupied && (
                <RowButton
                    label="Watch"
                    tooltip={disabled ?? 'Spectate this server'}
                    disabled={disabled !== null}
                    onClick={() => join.onWatch(server)}
                    icon={<Eye aria-hidden className="size-3" />}
                    accent={false}
                />
            )}
            <FavoriteStar
                name={serverLabel(server)}
                isFavorited={favorite.isFavorited}
                onToggle={favorite.onToggle}
                size="sm"
                className="touch:min-h-11 touch:min-w-11"
            />
        </div>
    )
}
