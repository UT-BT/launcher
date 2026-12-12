import { useState } from 'react'
import { Ban, MoreHorizontal, Undo2, UserMinus, UserPlus } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/app/components/ui/dropdown-menu'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import {
    addFriend, blockPlayer, removeFriend, unblockPlayer, PLAYER_ID, type SyncMe,
} from '@/app/utils/syncMe'
import { FRIEND_BUTTON, FRIEND_BUTTON_ACCENT, FRIEND_BUTTON_QUIET } from './FriendBits'

export interface ProfileRelation {
    friend: boolean
    blocked: boolean
}

export function profileRelation(data: SyncMe, playerId: string): ProfileRelation {
    return {
        friend: data.friends.some(friend => friend.id === playerId),
        blocked: data.blocked.some(person => person.id === playerId),
    }
}

interface ProfileFriendButtonsProps {
    relation: ProfileRelation
    busy: boolean
    error: string | null
    onFriend: () => void
    onBlock: () => void
}

export function ProfileFriendButtons({ relation, busy, error, onFriend, onBlock }: ProfileFriendButtonsProps) {
    return (
        <div className="flex flex-wrap items-center gap-2" data-profile-friend-actions>
            <button
                type="button"
                disabled={busy}
                onClick={onFriend}
                className={cn(FRIEND_BUTTON, relation.friend ? FRIEND_BUTTON_QUIET : FRIEND_BUTTON_ACCENT)}
            >
                {relation.friend ? <UserMinus className="size-3.5" /> : <UserPlus className="size-3.5" />}
                {relation.friend ? 'Remove friend' : 'Add friend'}
            </button>
            <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                    <button
                        type="button"
                        aria-label="More player actions"
                        disabled={busy}
                        className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET, 'px-2')}
                    >
                        <MoreHorizontal className="size-4" />
                    </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                    <DropdownMenuItem
                        onClick={onBlock}
                        className="text-muted-foreground focus:text-foreground focus:bg-hairline/10 cursor-pointer touch:min-h-11"
                    >
                        {relation.blocked ? <Undo2 className="mr-2 size-4" /> : <Ban className="mr-2 size-4" />}
                        <span>{relation.blocked ? 'Unblock' : 'Block'}</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            {error && <p role="alert" className="basis-full text-xs text-red-300">{error}</p>}
        </div>
    )
}

export function ProfileFriendActions({ accessToken, playerId }: { accessToken: string; playerId: string }) {
    const sync = useSyncMe(accessToken)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)

    if (!sync.data || !PLAYER_ID.test(playerId)) return null
    const relation = profileRelation(sync.data, playerId)

    const run = (call: (token: string) => Promise<SyncMe>) => {
        setBusy(true)
        setError(null)
        void sync.write(call).then(message => {
            setBusy(false)
            setError(message)
        })
    }

    return (
        <ProfileFriendButtons
            relation={relation}
            busy={busy}
            error={error}
            onFriend={() => run(token => relation.friend ? removeFriend(token, playerId) : addFriend(token, playerId))}
            onBlock={() => run(token => relation.blocked ? unblockPlayer(token, playerId) : blockPlayer(token, playerId))}
        />
    )
}
