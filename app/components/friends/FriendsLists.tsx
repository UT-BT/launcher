import { useState, type ReactNode } from 'react'
import { UserMinus, UserPlus, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { PlayerSearchInput } from '@/app/components/pages/teams/PlayerSearchInput'
import { ErrorBanner, SectionCard } from '@/app/components/pages/teams/teamsShared'
import { displayMapName } from '@/app/utils/format'
import { displayServerName, type Server } from '@/app/utils/server-utils'
import { addFriend, removeFriend, unblockPlayer, type SyncFriend, type SyncMe, type SyncPerson, type SyncPlaying } from '@/app/utils/syncMe'
import {
    FRIEND_BUTTON, FRIEND_BUTTON_ACCENT, FRIEND_BUTTON_DANGER, FRIEND_BUTTON_QUIET,
    FriendJoinButton, FriendJoinStatusLine, OwnOffHint, type FriendJoinControl,
} from './FriendBits'

export const FRIENDS_LINE = 'Friends can join you without asking.'
export const BLOCKED_LINE = "A blocked player isn't told."
export const NO_FRIENDS = "No friends yet. Add one by name, or from a player's profile."
export const NO_ADDED_YOU = 'Nobody else has added you yet.'
export const NO_BLOCKED = "You haven't blocked anyone."

const NEAR_CAP = 0.9

export function nearCap(count: number, max: number | null): boolean {
    return max !== null && count >= Math.floor(max * NEAR_CAP)
}

export function whereLine(playing: SyncPlaying | null, servers: readonly Server[]): string {
    if (!playing) return 'Not playing now'
    const server = servers.find(entry => entry.id === playing.server_id)
    const doing = playing.spectator ? 'Spectating' : 'Playing'
    const map = displayMapName(server?.map_name ?? playing.map_name)
    return server ? `${doing} ${map} on ${displayServerName(server)}` : `${doing} ${map}`
}

function Row({ person, children, details }: { person: SyncPerson; children?: ReactNode; details?: ReactNode }) {
    return (
        <li className="rounded-lg border border-hairline/5 bg-hairline/[0.03] px-3 py-2.5 space-y-1.5" data-person={person.id}>
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                <div className="min-w-0 flex-1 basis-40">
                    <PlayerInfo userId={person.id} alias={person.name} size="sm" className="touch:min-h-11" />
                </div>
                {children && <div className="flex shrink-0 flex-wrap items-center gap-1.5">{children}</div>}
            </div>
            {details}
        </li>
    )
}

export interface ListActions {
    busy: string | null
    act: (key: string, section: SectionKey, call: (token: string) => Promise<SyncMe>) => void
}

export type SectionKey = 'friends' | 'added' | 'blocked'

interface FriendsSectionProps {
    accessToken: string
    friends: SyncFriend[]
    maxList: number | null
    excludeIds: Set<string>
    servers: readonly Server[]
    join: FriendJoinControl | null
    error: string | null
    actions: ListActions
}

function FriendRow({ friend, servers, join, actions }: {
    friend: SyncFriend
    servers: readonly Server[]
    join: FriendJoinControl | null
    actions: ListActions
}) {
    const [confirming, setConfirming] = useState(false)
    const busy = actions.busy === `remove:${friend.id}`
    return (
        <Row
            person={friend}
            details={(
                <>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        {friend.trusts_you && (
                            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-semibold text-emerald-300">
                                Added you too
                            </span>
                        )}
                        <span className={friend.playing ? 'text-foreground/90' : 'text-muted-foreground'} data-friend-where>
                            {whereLine(friend.playing, servers)}
                        </span>
                    </div>
                    {confirming && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            <span>Remove {friend.name} from Friends?</span>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => actions.act(`remove:${friend.id}`, 'friends', token => removeFriend(token, friend.id))}
                                className={cn(FRIEND_BUTTON, FRIEND_BUTTON_DANGER)}
                            >
                                Remove
                            </button>
                            <button type="button" onClick={() => setConfirming(false)} className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET)}>
                                Cancel
                            </button>
                        </div>
                    )}
                    {join && <FriendJoinStatusLine friendId={friend.id} control={join} />}
                </>
            )}
        >
            {join && <FriendJoinButton friend={friend} control={join} />}
            {!confirming && (
                <button
                    type="button"
                    aria-label={`Remove ${friend.name}`}
                    onClick={() => setConfirming(true)}
                    className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET)}
                >
                    <UserMinus className="size-3.5" />
                    Remove
                </button>
            )}
        </Row>
    )
}

export function FriendsSection({ accessToken, friends, maxList, excludeIds, servers, join, error, actions }: FriendsSectionProps) {
    const showOwnOff = join !== null && join.ownOff && friends.some(friend => friend.join !== null)
    const count = nearCap(friends.length, maxList)
        ? <span className="text-xs font-semibold tabular-nums text-amber-300" data-friends-count>{friends.length} of {maxList}</span>
        : undefined
    return (
        <SectionCard title="Friends" subtitle={FRIENDS_LINE} action={count}>
            <div className="space-y-1.5 touch:[&_input]:min-h-11">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Add friend</span>
                <PlayerSearchInput
                    accessToken={accessToken}
                    excludeIds={excludeIds}
                    disabled={actions.busy === 'add'}
                    placeholder="Search players by name…"
                    onPick={player => actions.act('add', 'friends', token => addFriend(token, String(player.id)))}
                />
            </div>
            <ErrorBanner message={error} />
            {showOwnOff && <OwnOffHint />}
            {friends.length === 0 ? (
                <p className="text-sm text-muted-foreground">{NO_FRIENDS}</p>
            ) : (
                <ul className="space-y-2" aria-label="Friends">
                    {friends.map(friend => (
                        <FriendRow key={friend.id} friend={friend} servers={servers} join={join} actions={actions} />
                    ))}
                </ul>
            )}
        </SectionCard>
    )
}

export function AddedYouSection({ people, error, actions }: { people: SyncPerson[]; error: string | null; actions: ListActions }) {
    return (
        <SectionCard title="Added you">
            <ErrorBanner message={error} />
            {people.length === 0 ? (
                <p className="text-sm text-muted-foreground">{NO_ADDED_YOU}</p>
            ) : (
                <ul className="space-y-2" aria-label="Added you">
                    {people.map(person => (
                        <Row key={person.id} person={person}>
                            <button
                                type="button"
                                aria-label={`Add ${person.name} back`}
                                disabled={actions.busy === `add-back:${person.id}`}
                                onClick={() => actions.act(`add-back:${person.id}`, 'added', token => addFriend(token, person.id))}
                                className={cn(FRIEND_BUTTON, FRIEND_BUTTON_ACCENT)}
                            >
                                <UserPlus className="size-3.5" />
                                Add back
                            </button>
                        </Row>
                    ))}
                </ul>
            )}
        </SectionCard>
    )
}

export function BlockedSection({ people, error, actions }: { people: SyncPerson[]; error: string | null; actions: ListActions }) {
    return (
        <SectionCard title="Blocked" subtitle={BLOCKED_LINE}>
            <ErrorBanner message={error} />
            {people.length === 0 ? (
                <p className="text-sm text-muted-foreground">{NO_BLOCKED}</p>
            ) : (
                <ul className="space-y-2" aria-label="Blocked">
                    {people.map(person => (
                        <Row key={person.id} person={person}>
                            <button
                                type="button"
                                aria-label={`Unblock ${person.name}`}
                                disabled={actions.busy === `unblock:${person.id}`}
                                onClick={() => actions.act(`unblock:${person.id}`, 'blocked', token => unblockPlayer(token, person.id))}
                                className={cn(FRIEND_BUTTON, FRIEND_BUTTON_QUIET)}
                            >
                                <Undo2 className="size-3.5" />
                                Unblock
                            </button>
                        </Row>
                    ))}
                </ul>
            )}
        </SectionCard>
    )
}
