import { displayMapName } from '@/app/utils/format'
import {
    compareByPing, getServerType, isOccupied, knownPing, serverSyncGroup,
    type Server, type ServerPlayer, type SyncedGroup,
} from '@/app/utils/server-utils'
import { PLAYER_ID, type PlayAnswer, type SyncFriend, type SyncMe } from '@/app/utils/syncMe'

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
    ownServer: 'You will get your own server to play this map together with them.',
    noFreeServer: 'No free server right now. Watch them instead, or try again in a minute.',
    ready: 'Ready: already linked with their group',
    ownOff: "Your Sync Privacy is Off, so you can't play together.",
    signedOut: 'Sign in to play together.',
    inGame: 'Unreal Tournament has the link. You link up once you spawn.',
    linked: "You're linked with the group. Have fun!",
    together: 'Get your own server on their map, linked with theirs',
    askFirst: 'Ask first. They see it between runs.',
    notJoinable: 'Nobody here can be joined right now.',
    checking: 'Checking who you can play with',
} as const

export const PLAY_LABELS = {
    together: 'Play together',
    ask: 'Ask to play',
    none: 'Not joinable',
} as const

export const GROUP_LINES = {
    help: 'Joining a synced group links you with everyone in it. Select a player below to ask if you can join.',
    watch: 'You can follow every player in the group from whichever server you pick.',
    askPick: 'Choose a player in the group to ask.',
    watchPick: 'Pick a server in the group to spectate',
} as const

export type PlayLink = 'friend' | 'open' | 'accepted' | 'ask'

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

export function relationLine(name: string, link: PlayLink): string {
    return link === 'accepted' ? `${name} accepted your request! Select a server below to link up.` : PLAY_LINES.ownServer
}

export const GAME_STEP = {
    start: 'Starting Unreal Tournament',
    open: 'Switching your game to the server',
} as const

export interface PlayStep {
    text: string
    ongoing: boolean
}

const ongoing = (text: string): PlayStep => ({ text, ongoing: true })

export function playSteps({ server, mapName, gameOpen }: { server: Server; mapName: string; gameOpen: boolean }): PlayStep[] {
    const map = displayMapName(mapName)
    return [
        ongoing('Putting a hold on the server for you'),
        sameMap(server.map_name, mapName)
            ? { text: `The server is already on ${map}`, ongoing: false }
            : ongoing(`Switching the server to ${map}`),
        ongoing(gameOpen ? GAME_STEP.open : GAME_STEP.start),
        ongoing('Linking together with the group'),
    ]
}

export const stepText = (step: PlayStep, current: boolean): string => current && step.ongoing ? `${step.text}…` : step.text

export function linkConfirmed(servers: Server[], chosenId: string, selfId: string | null, target: PlayTarget): boolean {
    if (selfId === null) return false
    const chosen = servers.find(server => server.id === chosenId)
    const theirs = friendServerOf(servers, target)
    const group = chosen ? serverSyncGroup(chosen) : null
    const theirGroup = theirs ? serverSyncGroup(theirs) : null
    if (!chosen || group === null || theirGroup === null || group.id !== theirGroup.id) return false
    return chosen.players.some(p => !p.is_spectator && p.id === selfId)
}

const linkablePlayers = (server: Server, selfId: string | null): ServerPlayer[] =>
    server.players.filter(p => !p.is_spectator && PLAYER_ID.test(p.id) && p.id !== selfId)

const targetOn = (server: Server, p: ServerPlayer): PlayTarget =>
    ({ id: p.id, name: p.alias ?? p.name, serverId: server.id, mapName: server.map_name })

export type PlayAnswers = ReadonlyMap<string, PlayAnswer>

export type PlayPick =
    | { answer: PlayAnswer; target: PlayTarget }
    | { answer: null; target: null }

const NOBODY: PlayPick = { answer: null, target: null }

export function playAnswers(data: SyncMe | null): PlayAnswers | null {
    return data ? new Map(data.joinable.map(entry => [entry.id, entry.answer])) : null
}

function bestPick(servers: Server[], friendIds: ReadonlySet<string> | null, selfId: string | null, answers: PlayAnswers): PlayPick | null {
    let best: PlayPick | null = null
    let bestRank = Infinity
    for (const server of servers) {
        for (const p of linkablePlayers(server, selfId)) {
            best ??= NOBODY
            const answer = answers.get(p.id)
            if (!answer) continue
            const rank = friendIds?.has(p.id) ? 0 : answer === 'play' ? 1 : 2
            if (rank < bestRank) {
                bestRank = rank
                best = { answer, target: targetOn(server, p) }
            }
        }
    }
    return best
}

export function rowPick(server: Server, friendIds: ReadonlySet<string> | null, selfId: string | null, answers: PlayAnswers): PlayPick | null {
    return bestPick([server], friendIds, selfId, answers)
}

export function groupPick(group: SyncedGroup, friendIds: ReadonlySet<string> | null, selfId: string | null, answers: PlayAnswers): PlayPick | null {
    return bestPick(group.listed, friendIds, selfId, answers)
}

export interface TogetherButton {
    label: string
    tooltip: string
    disabledReason: string | null
    open: { target: PlayTarget; ask: boolean } | null
}

const disabledTogether = (reason: string, label: string = PLAY_LABELS.together): TogetherButton =>
    ({ label, tooltip: reason, disabledReason: reason, open: null })

export function togetherButton(pick: PlayPick, { signedIn, ownOff, loaded, gameReason }: {
    signedIn: boolean
    ownOff: boolean
    loaded: boolean
    gameReason: string | null
}): TogetherButton {
    if (!signedIn) return disabledTogether(PLAY_LINES.signedOut)
    if (ownOff) return disabledTogether(PLAY_LINES.ownOff)
    if (!loaded) return disabledTogether(PLAY_LINES.checking)
    if (pick.answer === null) return disabledTogether(PLAY_LINES.notJoinable, PLAY_LABELS.none)
    const ask = pick.answer === 'ask'
    return {
        label: ask ? PLAY_LABELS.ask : PLAY_LABELS.together,
        tooltip: ask ? PLAY_LINES.askFirst : PLAY_LINES.together,
        disabledReason: gameReason,
        open: { target: pick.target, ask },
    }
}

export function groupButton(pick: PlayPick, context: Parameters<typeof togetherButton>[1]): TogetherButton {
    const button = togetherButton(pick, context)
    return button.open?.ask ? { ...button, tooltip: GROUP_LINES.askPick } : button
}

export type GroupPlayOpen = { kind: 'together'; target: PlayTarget } | { kind: 'pick' } | null

export function groupPlayOpen(button: TogetherButton): GroupPlayOpen {
    if (button.disabledReason !== null || !button.open) return null
    return button.open.ask ? { kind: 'pick' } : { kind: 'together', target: button.open.target }
}

export interface GroupPlayer {
    player: ServerPlayer
    server: Server
    answer: PlayAnswer | null
    target: PlayTarget | null
}

export function groupPlayers(group: SyncedGroup, selfId: string | null, answers: PlayAnswers): GroupPlayer[] {
    const players = group.listed.flatMap(server => server.players
        .filter(p => !p.is_spectator && p.id !== selfId)
        .map((player): GroupPlayer => {
            const answer = PLAYER_ID.test(player.id) ? answers.get(player.id) ?? null : null
            return { player, server, answer, target: answer ? targetOn(server, player) : null }
        }))
    return [...players.filter(entry => entry.answer), ...players.filter(entry => !entry.answer)]
}

export const groupServersToWatch = (group: SyncedGroup): Server[] => group.listed.filter(isOccupied)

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
