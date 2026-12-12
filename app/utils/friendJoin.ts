import {
    displayServerName, getServerType, hasFreeSlot, serverSyncGroup, type Server, type ServerType,
} from '@/app/utils/server-utils'
import { PLAYER_ID, type SyncJoinKind, type SyncPlaying } from '@/app/utils/syncMe'

export type FriendServerRule = 'group' | 'map' | 'empty'

export type FriendServerPick =
    | { kind: 'server'; server: Server; rule: FriendServerRule; withOption: boolean }
    | { kind: 'none'; message: string }

export const OWN_OFF_HINT = 'Set Who can join you to anything but Off to join friends'

const UNKNOWN_PING = 999
const JOINABLE_TYPES: ReadonlySet<ServerType> = new Set(['Certified', 'Casual'])

const knownPing = (server: Server): number | null =>
    typeof server.ping === 'number' && Number.isFinite(server.ping) && server.ping > 0 && server.ping < UNKNOWN_PING
        ? server.ping
        : null

export function byPing(a: Server, b: Server): number {
    const pa = knownPing(a)
    const pb = knownPing(b)
    if (pa !== null && pb !== null && pa !== pb) return pa - pb
    if (pa === null && pb !== null) return 1
    if (pa !== null && pb === null) return -1
    return displayServerName(a).localeCompare(displayServerName(b)) || a.id.localeCompare(b.id)
}

const open = (server: Server): boolean => server.password_protected !== true && hasFreeSlot(server)

const lowest = (servers: Server[]): Server | undefined => [...servers].sort(byPing)[0]

export function friendJoinType(server: Pick<Server, 'ruleset' | 'tournament'>): ServerType | null {
    if (server.tournament === true) return null
    const type = getServerType(server)
    return JOINABLE_TYPES.has(type) ? type : null
}

export function noFreeServerLine(type: ServerType | null): string {
    return type ? `No free ${type} server right now. Try again in a minute.` : 'No free server right now. Try again in a minute.'
}

export function pickFriendServer(servers: readonly Server[], playing: SyncPlaying): FriendServerPick {
    const theirs = servers.find(server => server.id === playing.server_id)
    if (!theirs) return { kind: 'none', message: noFreeServerLine(null) }
    const type = friendJoinType(theirs)
    if (!type) return { kind: 'none', message: noFreeServerLine(getServerType(theirs)) }

    const group = serverSyncGroup(theirs)
    const together = group
        ? servers.filter(server => serverSyncGroup(server)?.id === group.id)
        : [theirs]
    const inGroup = lowest(together.filter(open))
    if (inGroup) return { kind: 'server', server: inGroup, rule: 'group', withOption: false }

    const sameType = servers.filter(server => friendJoinType(server) === type && serverSyncGroup(server) === null && open(server))
    const map = theirs.map_name.toLowerCase()
    const onMap = lowest(sameType.filter(server => server.map_name.toLowerCase() === map))
    if (onMap) return { kind: 'server', server: onMap, rule: 'map', withOption: true }

    const empty = lowest(sameType.filter(server => server.player_count === 0 && server.spectators === 0))
    if (empty) return { kind: 'server', server: empty, rule: 'empty', withOption: true }

    return { kind: 'none', message: noFreeServerLine(type) }
}

export const SYNC_JOIN_NONCE_MAX = 999_999_999

const secureRandom = (): number => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32

export function createNonceSource(random: () => number = secureRandom): () => number {
    let previous = 0
    return () => {
        let next = previous
        while (next === previous) next = 1 + Math.floor(random() * SYNC_JOIN_NONCE_MAX)
        previous = next
        return next
    }
}

export function syncJoinValue(friendId: string, nonce: number): string {
    if (!PLAYER_ID.test(friendId)) throw new Error(`Invalid friend id: ${friendId}`)
    if (!Number.isSafeInteger(nonce) || nonce < 1 || nonce > SYNC_JOIN_NONCE_MAX) throw new Error(`Invalid nonce: ${nonce}`)
    return `${friendId}-${nonce}`
}

export function friendJoinLine(name: string, kind: SyncJoinKind, pick: FriendServerPick & { kind: 'server' }): string {
    if (kind === 'ask' && pick.withOption) return `Asking ${name}: they'll see it between runs`
    return `Joining ${name}`
}

export function friendJoinLabel(kind: SyncJoinKind): string {
    return kind === 'ask' ? 'Ask' : 'Join'
}
