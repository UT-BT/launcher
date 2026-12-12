import { Play, UserCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { OWN_OFF_HINT, friendJoinLabel } from '@/app/utils/friendJoin'
import type { FriendJoinStatus } from '@/app/hooks/useFriendJoin'
import type { SyncFriend } from '@/app/utils/syncMe'

export const FRIEND_BUTTON =
    'inline-flex shrink-0 items-center justify-center gap-1.5 px-3 py-1 touch:min-h-11 touch:min-w-11 rounded-md text-xs font-medium border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed'

export const FRIEND_BUTTON_ACCENT =
    'border-accent-500/30 bg-accent-500/10 text-accent-300 hover:bg-accent-500/25 hover:text-accent-100 hover:border-accent-500/50'

export const FRIEND_BUTTON_QUIET =
    'border-hairline/10 bg-hairline/5 text-muted-foreground hover:bg-hairline/10 hover:text-foreground hover:border-hairline/20'

export const FRIEND_BUTTON_DANGER =
    'border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/25 hover:text-red-200 hover:border-red-500/50'

export interface FriendJoinControl {
    ownOff: boolean
    ready: boolean
    pending: string | null
    status: FriendJoinStatus | null
    onJoin: (friend: SyncFriend) => void
}

export function FriendJoinButton({ friend, control, named = false }: { friend: SyncFriend; control: FriendJoinControl; named?: boolean }) {
    if (!friend.join || !friend.playing) return null
    const label = friendJoinLabel(friend.join)
    return (
        <button
            type="button"
            aria-label={`${label} ${friend.name}`}
            data-friend-join={friend.join}
            onClick={() => control.onJoin(friend)}
            disabled={control.ownOff || !control.ready || control.pending !== null}
            className={cn(FRIEND_BUTTON, FRIEND_BUTTON_ACCENT)}
        >
            <Play className="size-3 fill-current" />
            {named ? `${label} ${friend.name}` : label}
        </button>
    )
}

export function FriendJoinStatusLine({ friendId, control }: { friendId?: string; control: FriendJoinControl }) {
    const status = control.status
    if (!status || (friendId !== undefined && status.friendId !== friendId)) return null
    return (
        <p role="status" className={cn('text-xs', status.failed ? 'text-amber-300' : 'text-accent-300')}>
            {status.line}
        </p>
    )
}

export function OwnOffHint({ className }: { className?: string }) {
    return <p className={cn('text-xs text-muted-foreground', className)} data-own-off-hint>{OWN_OFF_HINT}</p>
}

export function FriendMarker({ names, className }: { names: string[]; className?: string }) {
    if (names.length === 0) return null
    const label = names.length === 1 ? '1 friend' : `${names.length} friends`
    return (
        <div className={cn('flex min-w-0 items-start gap-1.5 text-xs text-accent-300', className)} data-friend-marker>
            <span role="img" aria-label={label} className="inline-flex shrink-0 items-center gap-1 font-bold tabular-nums">
                <UserCheck aria-hidden className="size-3.5" />
                {names.length}
            </span>
            <span className="min-w-0 break-words text-foreground/80">{names.join(', ')}</span>
        </div>
    )
}
