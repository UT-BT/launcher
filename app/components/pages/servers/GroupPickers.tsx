import { Eye, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { displayMapName } from '@/app/utils/format'
import { GROUP_LINES, PLAY_LABELS, PLAY_LINES, type GroupPlayer, type PlayTarget } from '@/app/utils/playTogether'
import type { Server } from '@/app/utils/server-utils'
import { RowButton, ServerFlag, ServerThumbnail } from './ServerCells'

export type GroupPickerKind = 'ask' | 'watch'

export const GROUP_PICKER_TITLES: Record<GroupPickerKind, string> = {
    ask: 'Ask to play',
    watch: 'Watch the group',
}

export const GROUP_PICKER_EMPTY = 'Nobody is playing in this group right now.'

export const GROUP_WATCH = 'Watch'

const ROW = 'flex min-h-11 min-w-0 items-center gap-3 rounded-lg border border-hairline/10 px-3 py-2'

function MapLine({ mapName }: { mapName: string }) {
    return <span className="block truncate text-xs text-muted-foreground" title={mapName}>{displayMapName(mapName)}</span>
}

function Empty() {
    return <p className="text-sm text-muted-foreground" data-group-picker-empty>{GROUP_PICKER_EMPTY}</p>
}

type ChoiceState = 'play' | 'ask' | 'none'

const stateOf = (entry: GroupPlayer): ChoiceState => entry.answer ?? 'none'

const CHOICES: Record<ChoiceState, { label: string; tooltip: string }> = {
    play: { label: PLAY_LABELS.together, tooltip: PLAY_LINES.together },
    ask: { label: PLAY_LABELS.ask, tooltip: PLAY_LINES.askFirst },
    none: { label: PLAY_LABELS.none, tooltip: PLAY_LABELS.none },
}

export function GroupAskList({ players, onChoose, friendIds }: {
    players: GroupPlayer[]
    onChoose: (target: PlayTarget, ask: boolean) => void
    friendIds: ReadonlySet<string> | null
}) {
    if (players.length === 0) return <Empty />
    return (
        <ul aria-label="Players in the group" className="space-y-1">
            {players.map(entry => {
                const state = stateOf(entry)
                const target = entry.target
                return (
                    <li
                        key={`${entry.server.id}-${entry.player.id}-${entry.player.name}`}
                        className={cn(ROW, state === 'none' && 'opacity-50')}
                        data-group-player={entry.player.id}
                        data-group-player-state={state}
                    >
                        <span className="min-w-0 flex-1 space-y-0.5">
                            <PlayerInfo
                                userId={entry.player.id}
                                alias={entry.player.alias ?? entry.player.name}
                                title={entry.player.active_title}
                                size="sm"
                                friend={friendIds?.has(entry.player.id) ?? false}
                                interactive={false}
                                className="min-w-0"
                            />
                            <MapLine mapName={entry.server.map_name} />
                        </span>
                        <ServerFlag server={entry.server} />
                        <RowButton
                            label={CHOICES[state].label}
                            tooltip={CHOICES[state].tooltip}
                            disabled={target === null}
                            onClick={() => {
                                if (target) onChoose(target, state === 'ask')
                            }}
                            icon={<Users aria-hidden className="size-3" />}
                            accent={state !== 'none'}
                        />
                    </li>
                )
            })}
        </ul>
    )
}

export function personToWatch(server: Server): string | null {
    const players = server.players.filter(player => !player.is_spectator)
    return players.length === 1 && server.player_count <= 1 ? players[0].id : null
}

export function GroupWatchList({ servers, onWatch, friendIds }: {
    servers: Server[]
    onWatch: (server: Server, follow: string | null) => void
    friendIds: ReadonlySet<string> | null
}) {
    if (servers.length === 0) return <Empty />
    return (
        <ul aria-label="Servers in the group" className="space-y-1">
            {servers.map(server => {
                const players = server.players.filter(player => !player.is_spectator)
                const first = players[0]
                const more = Math.max(server.player_count, players.length) - (first ? 1 : 0)
                return (
                    <li key={server.id} className={ROW} data-group-watch={server.id}>
                        <ServerThumbnail server={server} className="size-9 shrink-0" />
                        <span className="min-w-0 flex-1 space-y-0.5">
                            <span className="flex min-w-0 items-center gap-1.5">
                                {first && (
                                    <PlayerInfo
                                        userId={first.id}
                                        alias={first.alias ?? first.name}
                                        title={first.active_title}
                                        size="sm"
                                        friend={friendIds?.has(first.id) ?? false}
                                        interactive={false}
                                        className="min-w-0"
                                    />
                                )}
                                {more > 0 && <span className="shrink-0 text-xs font-semibold text-muted-foreground">+{more}</span>}
                            </span>
                            <MapLine mapName={server.map_name} />
                        </span>
                        <ServerFlag server={server} />
                        <RowButton
                            label={GROUP_WATCH}
                            tooltip="Spectate this server"
                            disabled={false}
                            onClick={() => onWatch(server, personToWatch(server))}
                            icon={<Eye aria-hidden className="size-3" />}
                            accent={false}
                        />
                    </li>
                )
            })}
        </ul>
    )
}

export function GroupPickerLine({ kind }: { kind: GroupPickerKind }) {
    return (
        <p className="text-sm text-muted-foreground" data-group-picker-line>
            {kind === 'ask' ? GROUP_LINES.help : GROUP_LINES.watch}
        </p>
    )
}
