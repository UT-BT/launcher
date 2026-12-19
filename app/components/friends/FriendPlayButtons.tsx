import { Eye, Play } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SplitActionButton, type SplitAction } from '@/app/components/shared/SplitActionButton'
import { PLAY_LABELS, PLAY_LINES, playTarget, type PlayTarget } from '@/app/utils/playTogether'
import type { SyncFriend } from '@/app/utils/syncMe'
import { openFriendsSettings } from './friendsDockState'

export interface FriendPlay {
    disabledReason: string | null
    ownOff: boolean
    onPlay: (target: PlayTarget) => void
    onWatch: (friend: SyncFriend) => void
}

export function friendPlayActions(friend: SyncFriend, play: FriendPlay, busy: boolean, joinable: boolean): SplitAction[] {
    const target = playTarget(friend)
    const actions: SplitAction[] = []
    if (target) {
        const notJoinable = !play.ownOff && !joinable
        actions.push({
            id: 'play',
            label: notJoinable ? PLAY_LABELS.none : 'Play',
            name: notJoinable ? undefined : `Play with ${friend.name}`,
            hint: null,
            disabledReason: play.ownOff ? PLAY_LINES.ownOff : notJoinable ? PLAY_LINES.notJoinable : play.disabledReason,
            icon: <Play aria-hidden className="size-3 fill-current" />,
            accent: true,
            onSelect: () => play.onPlay(target),
        })
    }
    actions.push({
        id: 'watch',
        label: 'Watch',
        name: `Watch ${friend.name}`,
        hint: null,
        disabledReason: play.disabledReason,
        busy,
        icon: <Eye aria-hidden className="size-3" />,
        accent: false,
        onSelect: () => play.onWatch(friend),
    })
    return actions
}

export function FriendPlayButtons({ friend, play, busy, joinable }: { friend: SyncFriend; play: FriendPlay; busy: boolean; joinable: boolean }) {
    if (!friend.playing) return null
    return <SplitActionButton actions={friendPlayActions(friend, play, busy, joinable)} menuLabel={`Join options for ${friend.name}`} />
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
