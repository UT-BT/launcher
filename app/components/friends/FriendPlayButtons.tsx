import type { ReactNode } from 'react'
import { Eye, Play } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tooltip } from '@/app/components/ui/tooltip'
import { PLAY_LINES, playTarget, type PlayTarget } from '@/app/utils/playTogether'
import type { SyncFriend } from '@/app/utils/syncMe'
import { FRIEND_BUTTON, FRIEND_BUTTON_ACCENT, FRIEND_BUTTON_QUIET } from './FriendBits'
import { openFriendsSettings } from './friendsDockState'

export interface FriendPlay {
    disabledReason: string | null
    ownOff: boolean
    onPlay: (target: PlayTarget) => void
    onWatch: (friend: SyncFriend) => void
}

function Hinted({ hint, children }: { hint: string | null; children: ReactNode }) {
    if (!hint) return <>{children}</>
    return (
        <Tooltip content={hint} side="top">
            <span className="inline-flex">{children}</span>
        </Tooltip>
    )
}

export function FriendPlayButtons({ friend, play, busy }: { friend: SyncFriend; play: FriendPlay; busy: boolean }) {
    if (!friend.playing) return null
    const target = playTarget(friend)
    const playReason = play.ownOff ? PLAY_LINES.ownOff : play.disabledReason
    return (
        <>
            {target && (
                <Hinted hint={playReason}>
                    <button
                        type="button"
                        aria-label={`Play with ${friend.name}`}
                        disabled={playReason !== null}
                        onClick={() => play.onPlay(target)}
                        className={cn(FRIEND_BUTTON, FRIEND_BUTTON_ACCENT, 'px-2')}
                    >
                        <Play aria-hidden className="size-3 fill-current" />
                        Play
                    </button>
                </Hinted>
            )}
            <Hinted hint={play.disabledReason}>
                <button
                    type="button"
                    aria-label={`Watch ${friend.name}`}
                    disabled={play.disabledReason !== null || busy}
                    onClick={() => play.onWatch(friend)}
                    className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET, 'px-2')}
                >
                    <Eye aria-hidden className="size-3.5" />
                    Watch
                </button>
            </Hinted>
        </>
    )
}

export function OwnOffHint({ className }: { className?: string }) {
    return (
        <p className={cn('flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground', className)} data-own-off-hint>
            <span>{PLAY_LINES.ownOff}</span>
            <button
                type="button"
                onClick={openFriendsSettings}
                className="inline-flex items-center font-semibold text-accent-300 underline-offset-2 hover:underline cursor-pointer touch:min-h-11"
            >
                Change it in Settings › Friends
            </button>
        </p>
    )
}
