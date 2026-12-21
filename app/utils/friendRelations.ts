import type { SyncFriend, SyncMe } from './syncMe'

export type FriendRelation = 'none' | 'sent' | 'received' | 'friends' | 'blocked'

const hasId = (rows: readonly { id: string }[], id: string) => rows.some(row => row.id === id)

export function friendRelation(data: SyncMe, id: string): FriendRelation {
    if (hasId(data.blocked, id)) return 'blocked'
    if (hasId(data.friends, id)) return 'friends'
    if (hasId(data.requests.received, id)) return 'received'
    if (hasId(data.requests.sent, id)) return 'sent'
    return 'none'
}

const ADD_BY_NAME: Record<FriendRelation, string> = {
    none: 'Add',
    received: 'Accept',
    sent: 'Requested',
    friends: 'Friends',
    blocked: 'Blocked',
}

export function addByName(relation: FriendRelation): { label: string; actionable: boolean } {
    return { label: ADD_BY_NAME[relation], actionable: relation === 'none' || relation === 'received' }
}

export interface BlockByName {
    label: 'Block' | 'Unblock'
    action: 'block' | 'unblock'
    confirm: boolean
}

export function blockByName(relation: FriendRelation): BlockByName {
    if (relation === 'blocked') return { label: 'Unblock', action: 'unblock', confirm: false }
    return { label: 'Block', action: 'block', confirm: relation === 'friends' }
}

export const PILL_AVATARS = 3

export interface DockCounts {
    playing: number
    online: number
    friends: number
    received: number
    avatars: SyncFriend[]
}

export interface FriendGroups {
    playing: SyncFriend[]
    online: SyncFriend[]
    offline: SyncFriend[]
}

export function splitFriends(friends: readonly SyncFriend[]): FriendGroups {
    return {
        playing: friends.filter(friend => friend.playing !== null),
        online: friends.filter(friend => friend.playing === null && friend.online),
        offline: friends.filter(friend => friend.playing === null && !friend.online),
    }
}

export function dockCounts(data: SyncMe | null): DockCounts {
    if (!data) return { playing: 0, online: 0, friends: 0, received: 0, avatars: [] }
    const { playing, online } = splitFriends(data.friends)
    return {
        playing: playing.length,
        online: online.length,
        friends: data.friends.length,
        received: data.requests.received.length,
        avatars: playing.slice(0, PILL_AVATARS),
    }
}
