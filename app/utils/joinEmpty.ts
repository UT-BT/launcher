import { FLOW_MESSAGES } from '@/app/utils/playTogetherFlow'
import { DEFAULT_FILTERS, buildServerSections, compareByPing, getServerType, type Server } from '@/app/utils/server-utils'
import { joinServer, type GameLaunchPort } from '@/app/utils/serverJoin'

export const JOIN_EMPTY = 'Join empty server'

export const JOIN_EMPTY_LINES = {
    tooltip: 'Pick a region and join a free server there.',
    none: 'No server is free right now.',
    syncPrivacy: 'Choose who can join you on this server.',
    kind: 'Server type',
    join: 'Join',
    joining: 'Joining…',
    busy: FLOW_MESSAGES.busy,
    failed: "The game couldn't start.",
} as const

export type EmptyKind = 'certified' | 'casual'

export const EMPTY_KINDS: readonly EmptyKind[] = ['certified', 'casual']

export const EMPTY_KIND_LABELS: Record<EmptyKind, string> = { certified: 'Certified', casual: 'Casual' }

export interface EmptyChoice {
    server: Server
    favorite: boolean
}

export const freeServers = (servers: Server[]): Server[] => buildServerSections(servers, DEFAULT_FILTERS).free

export const freeNowLine = (count: number): string => {
    if (count === 0) return 'No servers free right now'
    return count === 1 ? '1 server free right now' : `${count} servers free right now`
}

const kindOf = (server: Server): EmptyKind | null => {
    if (server.tournament === true || server.password_protected === true) return null
    const type = getServerType(server)
    if (type === 'Certified') return 'certified'
    return type === 'Casual' ? 'casual' : null
}

export function emptyChoices(free: readonly Server[]): Record<EmptyKind, EmptyChoice[]> {
    const choices: Record<EmptyKind, EmptyChoice[]> = { certified: [], casual: [] }
    for (const server of free) {
        const kind = kindOf(server)
        if (kind) choices[kind].push({ server, favorite: false })
    }
    return choices
}

export const firstKind = (choices: Record<EmptyKind, EmptyChoice[]>): EmptyKind =>
    choices.certified.length === 0 && choices.casual.length > 0 ? 'casual' : 'certified'

export function specificChoices(free: readonly Server[], favorites: ReadonlySet<string>): EmptyChoice[] {
    const byPing = [...free].sort(compareByPing).map(server => ({ server, favorite: favorites.has(server.id) }))
    return [...byPing.filter(choice => choice.favorite), ...byPing.filter(choice => !choice.favorite)]
}

export function pickEmptyServer<T>(items: readonly T[], random: () => number): T | null {
    if (items.length === 0) return null
    return items[Math.min(items.length - 1, Math.floor(random() * items.length))]
}

export async function joinEmptyServer(port: GameLaunchPort, server: Server): Promise<string | null> {
    try {
        const result = await joinServer(port, server, false)
        return result.status === 'busy' ? JOIN_EMPTY_LINES.busy : null
    } catch (error) {
        return error instanceof Error && error.message ? error.message : JOIN_EMPTY_LINES.failed
    }
}
