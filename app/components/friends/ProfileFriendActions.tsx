import { useState } from 'react'
import { Ban, Check, MoreHorizontal, Undo2, UserMinus, UserPlus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/app/components/ui/dropdown-menu'
import { useSyncMe } from '@/app/hooks/useSyncMe'
import { friendRelation, type FriendRelation } from '@/app/utils/friendRelations'
import {
    addFriend, blockPlayer, removeFriend, unblockPlayer, PLAYER_ID, type SyncMe,
} from '@/app/utils/syncMe'
import { FRIEND_BUTTON, FRIEND_BUTTON_ACCENT, FRIEND_BUTTON_QUIET, RelationChip } from './FriendBits'

interface ProfileFriendButtonsProps {
    relation: FriendRelation
    busy: boolean
    error: string | null
    onFriend: () => void
    onBlock: () => void
}

function FriendButton({ relation, busy, onFriend }: Pick<ProfileFriendButtonsProps, 'relation' | 'busy' | 'onFriend'>) {
    switch (relation) {
        case 'none':
        case 'received': {
            const accept = relation === 'received'
            return (
                <button type="button" disabled={busy} onClick={onFriend} className={cn(FRIEND_BUTTON, FRIEND_BUTTON_ACCENT)}>
                    {accept ? <Check className="size-3.5" /> : <UserPlus className="size-3.5" />}
                    {accept ? 'Accept request' : 'Add friend'}
                </button>
            )
        }
        case 'sent':
        case 'friends': {
            const sent = relation === 'sent'
            return (
                <>
                    <RelationChip positive={!sent}>{sent ? 'Requested' : 'Friends'}</RelationChip>
                    <button
                        type="button"
                        aria-label={sent ? 'Cancel request' : 'Remove friend'}
                        disabled={busy}
                        onClick={onFriend}
                        className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET)}
                    >
                        {sent ? <X className="size-3.5" /> : <UserMinus className="size-3.5" />}
                        {sent ? 'Cancel' : 'Remove'}
                    </button>
                </>
            )
        }
        case 'blocked':
            return <RelationChip>Blocked</RelationChip>
    }
}

export function ProfileFriendButtons({ relation, busy, error, onFriend, onBlock }: ProfileFriendButtonsProps) {
    const blocked = relation === 'blocked'
    return (
        <div className="flex flex-wrap items-center gap-2" data-profile-friend-actions data-relation={relation}>
            <FriendButton relation={relation} busy={busy} onFriend={onFriend} />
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
                        {blocked ? <Undo2 className="mr-2 size-4" /> : <Ban className="mr-2 size-4" />}
                        <span>{blocked ? 'Unblock' : 'Block'}</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            {error && <p role="alert" className="basis-full text-xs text-red-300">{error}</p>}
        </div>
    )
}

function friendCall(relation: FriendRelation, playerId: string): ((token: string) => Promise<SyncMe>) | null {
    if (relation === 'none' || relation === 'received') return token => addFriend(token, playerId)
    if (relation === 'sent' || relation === 'friends') return token => removeFriend(token, playerId)
    return null
}

export function ProfileFriendActions({ accessToken, playerId }: { accessToken: string; playerId: string }) {
    const sync = useSyncMe(accessToken)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)

    if (!PLAYER_ID.test(playerId)) return null
    if (!sync.data) return sync.error ? <p role="alert" className="text-xs text-red-300">{sync.error}</p> : null
    const relation = friendRelation(sync.data, playerId)

    const run = (call: ((token: string) => Promise<SyncMe>) | null) => {
        if (!call) return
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
            onFriend={() => run(friendCall(relation, playerId))}
            onBlock={() => run(token => relation === 'blocked' ? unblockPlayer(token, playerId) : blockPlayer(token, playerId))}
        />
    )
}
