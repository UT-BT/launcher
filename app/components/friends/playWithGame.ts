import { capabilities, fetchGatewayServers } from '@/app/platform'
import { desktopGamePort } from '@/app/hooks/useServerJoin'
import { FLOW_MESSAGES } from '@/app/utils/playTogetherFlow'
import { knownPing, type Server } from '@/app/utils/server-utils'
import { joinServer, type JoinOptions, type JoinResult, type JoinTarget } from '@/app/utils/serverJoin'
import type { SyncFriend } from '@/app/utils/syncMe'

export const WATCH_MESSAGES = {
    unlisted: "That server isn't listed right now.",
    noList: "The server list can't be read right now. Try again in a minute.",
    failed: "The game couldn't start.",
} as const

export function launchPlayer(server: JoinTarget, options: JoinOptions): Promise<JoinResult> {
    return joinServer(desktopGamePort(), server, false, options)
}

export async function isGameOpen(): Promise<boolean> {
    try {
        return await desktopGamePort().isGameRunning()
    } catch {
        return false
    }
}

export async function spectate(server: JoinTarget, follow?: string): Promise<string | null> {
    try {
        const result = await joinServer(desktopGamePort(), server, true, { follow })
        return result.status === 'busy' ? FLOW_MESSAGES.busy : null
    } catch (error) {
        return error instanceof Error ? error.message : WATCH_MESSAGES.failed
    }
}

export async function spectateServerById(serverId: string, follow?: string): Promise<string | null> {
    let servers: Server[]
    try {
        servers = await fetchGatewayServers()
    } catch {
        return WATCH_MESSAGES.noList
    }
    const server = servers.find(candidate => candidate.id === serverId)
    return server ? spectate(server, follow) : WATCH_MESSAGES.unlisted
}

export function watchFriend(friend: SyncFriend): Promise<string | null> {
    if (!friend.playing) return Promise.resolve(WATCH_MESSAGES.unlisted)
    return spectateServerById(friend.playing.server_id, friend.id)
}

const PING_CONCURRENCY = 6

export async function pingMissing(servers: Server[], onPings: (pings: Map<string, number>) => void, isAlive: () => boolean): Promise<void> {
    if (!capabilities.ping) return
    const ips = Array.from(new Set(servers.filter(server => knownPing(server) === null && server.ping === undefined).map(server => server.ip)))
    for (let i = 0; i < ips.length && isAlive(); i += PING_CONCURRENCY) {
        const batch = ips.slice(i, i + PING_CONCURRENCY)
        const results = await Promise.all(batch.map(async ip => {
            try {
                return [ip, await window.conveyor.game.pingServer(ip)] as const
            } catch {
                return null
            }
        }))
        const pings = new Map(results.filter((entry): entry is readonly [string, number] => entry !== null))
        if (pings.size > 0 && isAlive()) onPings(pings)
    }
}
