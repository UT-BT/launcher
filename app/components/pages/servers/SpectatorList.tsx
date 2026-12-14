import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ExternalLink, Eye, Twitch } from 'lucide-react'
import { cn } from '@/lib/utils'
import { openExternal } from '@/app/platform'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/app/components/ui/dropdown-menu'
import { SPECTATOR_BOT_STREAM, isSpectatorBot, type ServerPlayer } from '@/app/utils/server-utils'

export const SPECTATOR_BOT_NAME = 'UTBT Spectator Bot'

const HOVER_CLOSE_MS = 150

export const watchingLabel = (count: number): string => `${count} watching`

export const spectatorListTitle = (count: number): string => `${count} ${count === 1 ? 'spectator' : 'spectators'}`

const COUNT = 'inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-muted-foreground'

export function WatchingCount({ count }: { count: number }) {
    return (
        <span role="img" aria-label={watchingLabel(count)} className={COUNT}>
            <Eye aria-hidden className="size-3.5" />
            <span aria-hidden>{count}</span>
        </span>
    )
}

function SpectatorBotItem() {
    return (
        <DropdownMenuItem
            onSelect={() => openExternal(SPECTATOR_BOT_STREAM)}
            className="cursor-pointer gap-2.5 touch:min-h-11 focus:bg-[#9146FF]/10 focus:text-foreground"
            data-spectator-bot
        >
            <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-md border border-hairline/5 bg-hairline/5">
                <Twitch className="size-3.5 text-[#9146FF]" />
            </span>
            <span className="min-w-0 flex-1 truncate text-xs font-semibold">{SPECTATOR_BOT_NAME}</span>
            <ExternalLink aria-hidden className="size-3 shrink-0 text-[#9146FF]" />
        </DropdownMenuItem>
    )
}

export function SpectatorRows({ spectators, friendIds }: { spectators: readonly ServerPlayer[]; friendIds: ReadonlySet<string> | null }) {
    return (
        <>
            <div className="border-b border-hairline/5 px-2 py-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                {spectatorListTitle(spectators.length)}
            </div>
            <div className="space-y-0.5 p-1" data-spectator-list>
                {spectators.map((player, index) => isSpectatorBot(player)
                    ? <SpectatorBotItem key={`${player.id}-${index}`} />
                    : (
                        <div key={`${player.id}-${index}`} className="flex min-h-8 items-center rounded-md px-2 py-1 touch:min-h-11" data-spectator>
                            <PlayerInfo
                                userId={player.id}
                                alias={player.alias ?? player.name}
                                title={player.active_title}
                                size="sm"
                                friend={friendIds?.has(player.id) ?? false}
                                className="min-w-0"
                            />
                        </div>
                    ))}
            </div>
        </>
    )
}

const isMouse = (event: PointerEvent) => event.pointerType === 'mouse'

export function SpectatorList({ count, spectators, friendIds }: {
    count: number
    spectators: readonly ServerPlayer[]
    friendIds: ReadonlySet<string> | null
}) {
    const [open, setOpen] = useState(false)
    const pinned = useRef(false)
    const byHover = useRef(false)
    const focusBefore = useRef<HTMLElement | null>(null)
    const trigger = useRef<HTMLButtonElement | null>(null)
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

    const cancelClose = () => {
        if (closeTimer.current) clearTimeout(closeTimer.current)
        closeTimer.current = null
    }
    useEffect(() => cancelClose, [])

    const change = (next: boolean) => {
        cancelClose()
        if (next) byHover.current = false
        else pinned.current = false
        setOpen(next)
    }

    const hoverOpen = (event: PointerEvent) => {
        if (!isMouse(event)) return
        cancelClose()
        if (open) return
        byHover.current = true
        focusBefore.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
        setOpen(true)
    }

    const hoverLeave = (event: PointerEvent) => {
        if (!isMouse(event) || pinned.current) return
        cancelClose()
        closeTimer.current = setTimeout(() => change(false), HOVER_CLOSE_MS)
    }

    const clickToggle = (event: PointerEvent) => {
        if (!isMouse(event) || event.button !== 0) return
        event.preventDefault()
        if (open && pinned.current) {
            change(false)
            return
        }
        cancelClose()
        pinned.current = true
        if (!open) byHover.current = false
        setOpen(true)
    }

    return (
        <DropdownMenu modal={false} open={open} onOpenChange={change}>
            <DropdownMenuTrigger
                ref={trigger}
                aria-label={watchingLabel(count)}
                onPointerEnter={hoverOpen}
                onPointerLeave={hoverLeave}
                onPointerDown={clickToggle}
                className={cn(
                    COUNT,
                    'rounded-md px-1.5 py-1 touch:min-h-11 touch:min-w-11 justify-center cursor-pointer transition-colors hover:bg-hairline/5 hover:text-foreground data-[state=open]:bg-hairline/10 data-[state=open]:text-foreground',
                )}
                data-watching
            >
                <Eye aria-hidden className="size-3.5" />
                <span aria-hidden>{count}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="center"
                className="min-w-56 max-w-80 p-0"
                onPointerEnter={cancelClose}
                onPointerLeave={hoverLeave}
                onInteractOutside={event => {
                    if (event.target instanceof Node && trigger.current?.contains(event.target)) event.preventDefault()
                }}
                onCloseAutoFocus={event => {
                    if (!byHover.current) return
                    event.preventDefault()
                    focusBefore.current?.focus({ preventScroll: true })
                    focusBefore.current = null
                }}
            >
                <SpectatorRows spectators={spectators} friendIds={friendIds} />
            </DropdownMenuContent>
        </DropdownMenu>
    )
}
