import { displayMapName } from '@/app/utils/format'
import {
    compareByPing, getServerType, isOccupied, knownPing, serverLabel, serverSyncGroup,
    type Server, type ServerPlayer, type SyncedGroup,
} from '@/app/utils/server-utils'
import { PLAYER_ID, type SyncFriend } from '@/app/utils/syncMe'

export interface PlayTarget {
    id: string
    name: string
    serverId: string
    mapName: string
}

export type ChoiceMark = 'ready' | 'on-map' | 'switches'

export interface PlayChoice {
    server: Server
    mark: ChoiceMark
}

export const PICK_SHOWN = 5

export const PLAY_LINES = {
    explanation: 'You get your own server on their map, linked with theirs.',
    noFreeServer: 'No free server right now. Watch them instead, or try again in a minute.',
    ready: 'Ready: already linked with their group',
    ownOff: "Your Sync Privacy is Off, so you can't play together.",
    signedOut: 'Sign in to play together.',
    inGame: 'Unreal Tournament has the link. You link up once you spawn.',
} as const

const sameMap = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

const isCandidate = (server: Server, from: Server | null): boolean => {
    if (from && server.id === from.id) return false
    if (isOccupied(server) || server.password_protected === true || server.tournament === true) return false
    return !from || getServerType(server) === getServerType(from)
}

export function friendServerOf(servers: Server[], target: PlayTarget): Server | null {
    return servers.find(server => server.players.some(p => !p.is_spectator && p.id === target.id))
        ?? servers.find(server => server.id === target.serverId)
        ?? null
}

export function playChoices(servers: Server[], from: Server | null, mapName: string): PlayChoice[] {
    const groupId = from ? serverSyncGroup(from)?.id ?? null : null
    const ready: Server[] = []
    const outside: Server[] = []
    for (const server of servers) {
        if (!isCandidate(server, from)) continue
        const group = serverSyncGroup(server)
        if (group === null) outside.push(server)
        else if (groupId !== null && group.id === groupId) ready.push(server)
    }
    return [
        ...ready.sort(compareByPing).map(server => ({ server, mark: 'ready' as const })),
        ...outside.sort(compareByPing).map(server => ({
            server,
            mark: sameMap(server.map_name, mapName) ? 'on-map' as const : 'switches' as const,
        })),
    ]
}

export function shownChoices(choices: PlayChoice[], showAll: boolean, selectedId: string | null = null): PlayChoice[] {
    if (showAll || choices.length <= PICK_SHOWN) return choices
    const first = choices.slice(0, PICK_SHOWN)
    const selected = choices.slice(PICK_SHOWN).find(choice => choice.server.id === selectedId)
    return selected ? [...first, selected] : first
}

export function preselectedChoice(choices: PlayChoice[], failed: ReadonlySet<string> = new Set()): PlayChoice | null {
    const open = choices.filter(choice => !failed.has(choice.server.id))
    let best: PlayChoice | null = null
    for (const choice of open) {
        const ping = knownPing(choice.server)
        if (ping === null) continue
        if (best === null || ping < (knownPing(best.server) ?? Infinity)) best = choice
    }
    return best ?? open[0] ?? null
}

export const showAllLabel = (count: number): string => `Show all ${count} free servers`

export function choiceLine(choice: PlayChoice, mapName: string): string {
    if (choice.mark === 'ready') return PLAY_LINES.ready
    const map = displayMapName(mapName)
    return choice.mark === 'on-map' ? `Already on ${map}` : `Switches to ${map}`
}

export function relationLine(name: string, friend: boolean): string {
    return friend ? 'Friends link up without asking.' : `${name} is asked first and sees it between runs.`
}

export const GAME_STEP = {
    start: 'Starting Unreal Tournament',
    open: 'Sending the link to Unreal Tournament',
} as const

export function playSteps({ server, mapName, name, friend, gameOpen }: {
    server: Server
    mapName: string
    name: string
    friend: boolean
    gameOpen: boolean
}): string[] {
    const label = serverLabel(server)
    const map = displayMapName(mapName)
    return [
        `Holding ${label} for you`,
        sameMap(server.map_name, mapName) ? `${label} is already on ${map}` : `Switching ${label} to ${map}`,
        gameOpen ? GAME_STEP.open : GAME_STEP.start,
        friend ? `Linking up with ${name}` : `Asking ${name} to link up`,
    ]
}

const linkablePlayers = (server: Server, selfId: string | null): ServerPlayer[] =>
    server.players.filter(p => !p.is_spectator && PLAYER_ID.test(p.id) && p.id !== selfId)

const targetOn = (server: Server, p: ServerPlayer): PlayTarget =>
    ({ id: p.id, name: p.alias ?? p.name, serverId: server.id, mapName: server.map_name })

export function rowTarget(server: Server, friendIds: ReadonlySet<string> | null, selfId: string | null): PlayTarget | null {
    const players = linkablePlayers(server, selfId)
    const p = players.find(candidate => friendIds?.has(candidate.id)) ?? players[0]
    return p ? targetOn(server, p) : null
}

export function groupTarget(group: SyncedGroup, friendIds: ReadonlySet<string> | null, selfId: string | null): PlayTarget | null {
    for (const server of group.listed) {
        const friend = linkablePlayers(server, selfId).find(p => friendIds?.has(p.id))
        if (friend) return targetOn(server, friend)
    }
    for (const server of group.listed) {
        const first = linkablePlayers(server, selfId)[0]
        if (first) return targetOn(server, first)
    }
    return null
}

export function playTarget(friend: SyncFriend): PlayTarget | null {
    if (!friend.playing || friend.playing.spectator) return null
    return { id: friend.id, name: friend.name, serverId: friend.playing.server_id, mapName: friend.playing.map_name }
}

const MAX_NONCE = 999_999_999

const cryptoRandom = (): number => crypto.getRandomValues(new Uint32Array(1))[0]

export function createNonceSource(random: () => number = cryptoRandom): () => number {
    let last = 0
    return () => {
        let next = (random() % MAX_NONCE) + 1
        while (next === last) next = (random() % MAX_NONCE) + 1
        last = next
        return next
    }
}

export const syncJoinValue = (accountId: string, nonce: number): string => `${accountId}-${nonce}`

export type InstallationStatus = 'valid' | 'no-install' | 'unsupported' | null | undefined

export function gameDisabledReason(status: InstallationStatus): string | null {
    if (status === 'valid') return null
    if (status === 'no-install') return 'No valid UT99 installation found'
    if (status === 'unsupported') return 'Unsupported game version'
    return 'Checking your UT99 installation'
}
