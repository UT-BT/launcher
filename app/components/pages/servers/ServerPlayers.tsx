import { useMemo } from 'react'
import { ExternalLink, Signal, Twitch } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import type { Server, ServerPlayer } from '@/app/utils/server-utils'

type Player = ServerPlayer

export const SPECTATOR_BOT_ID = '1348765109580861534'

export const byName = (players: Player[]): Player[] => [...players].sort((a, b) => a.name.localeCompare(b.name))

export const playerCountColor = (server: Pick<Server, 'player_count' | 'max_players'>): string =>
    server.player_count >= server.max_players ? 'text-rose-400' :
        server.player_count > 0 ? 'text-emerald-400' : 'text-muted-foreground'

export const PlayerRow = ({ player }: { player: Player }) => {
    const isBot = player.id === SPECTATOR_BOT_ID
    const pingColor = !player.ping ? 'text-muted-foreground' :
        player.ping < 100 ? 'text-green-500' :
            player.ping < 200 ? 'text-yellow-500' : 'text-red-500'

    const onClick = (e: React.MouseEvent) => {
        e.stopPropagation()
        if (isBot) window.open('https://twitch.tv/utbt_spectator', '_blank')
    }

    return (
        <div
            onClick={onClick}
            className={cn(
                'flex items-center gap-2.5 px-2 py-1.5 rounded-md transition-colors group/player',
                isBot ? 'cursor-pointer hover:bg-[#9146FF]/10' : 'hover:bg-hairline/5',
                player.is_spectator && !isBot && 'opacity-60',
            )}
        >
            <span className="flex-1 min-w-0">
                {isBot ? (
                    <span className="flex items-center gap-2.5 min-w-0">
                        <span className="size-6 rounded-md overflow-hidden bg-black/40 border border-hairline/5 shrink-0 flex items-center justify-center">
                            <Twitch className="size-3.5 text-[#9146FF] fill-[#9146FF]/20" />
                        </span>
                        <span className="text-xs font-semibold text-foreground truncate group-hover/player:text-[#9146FF]">
                            UTBT Spectator Bot
                        </span>
                    </span>
                ) : (
                    <PlayerInfo
                        userId={player.id}
                        alias={player.alias ?? player.name}
                        title={player.active_title}
                        size="sm"
                    />
                )}
            </span>
            {isBot && <ExternalLink className="size-3 text-[#9146FF] opacity-60 shrink-0" />}
            {!isBot && (
                <div className={cn('inline-flex items-center gap-1 text-xs font-bold tabular-nums shrink-0', pingColor)}>
                    <Signal className="size-3.5" />
                    {player.ping ? `${player.ping}ms` : '...'}
                </div>
            )}
        </div>
    )
}

export const ServerPlayerList = ({ players, count, countColor }: { players: Player[]; count: string; countColor: string }) => {
    const sorted = useMemo(() => byName(players), [players])
    return (
        <div className="min-w-0 flex-1">
            <span className={cn('text-xs font-bold tabular-nums', countColor)}>{count}</span>
            {sorted.length > 0 && (
                <div className="-mx-2 mt-1 space-y-0.5">
                    {sorted.map((p, i) => <PlayerRow key={`${p.id}-${p.name}-${i}`} player={p} />)}
                </div>
            )}
        </div>
    )
}
