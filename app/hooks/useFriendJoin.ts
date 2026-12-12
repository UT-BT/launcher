import { useCallback, useState } from 'react'
import { capabilities } from '@/app/platform'
import { useServerJoin } from '@/app/hooks/useServerJoin'
import {
    createNonceSource, friendJoinLine, friendJoinType, pickFriendServer, syncJoinValue,
} from '@/app/utils/friendJoin'
import type { Server } from '@/app/utils/server-utils'
import type { SyncFriend } from '@/app/utils/syncMe'

export interface FriendJoinStatus {
    friendId: string
    line: string
    failed: boolean
}

const nextNonce = createNonceSource()
const PING_CONCURRENCY = 6
const PING_TTL_MS = 60_000
const pingCache = new Map<string, { ping: number; at: number }>()

async function pingOnce(ip: string): Promise<number | undefined> {
    const cached = pingCache.get(ip)
    if (cached && Date.now() - cached.at < PING_TTL_MS) return cached.ping
    try {
        const ping = await window.conveyor.game.pingServer(ip)
        pingCache.set(ip, { ping, at: Date.now() })
        return ping
    } catch {
        return undefined
    }
}

async function withPings(servers: readonly Server[], playing: NonNullable<SyncFriend['playing']>): Promise<Server[]> {
    const theirs = servers.find(server => server.id === playing.server_id)
    if (!capabilities.ping || !theirs) return [...servers]
    const type = friendJoinType(theirs)
    if (!type) return [...servers]
    const ips = [...new Set(servers
        .filter(server => server.ping === undefined && friendJoinType(server) === type)
        .map(server => server.ip))]
    const pings = new Map<string, number>()
    for (let i = 0; i < ips.length; i += PING_CONCURRENCY) {
        const batch = ips.slice(i, i + PING_CONCURRENCY)
        const results = await Promise.all(batch.map(async ip => [ip, await pingOnce(ip)] as const))
        for (const [ip, ping] of results) if (ping !== undefined) pings.set(ip, ping)
    }
    return servers.map(server => server.ping === undefined && pings.has(server.ip) ? { ...server, ping: pings.get(server.ip) } : server)
}

export function useFriendJoin(servers: readonly Server[]) {
    const { join, notice, clearNotice } = useServerJoin()
    const [status, setStatus] = useState<FriendJoinStatus | null>(null)
    const [pending, setPending] = useState<string | null>(null)

    const joinFriend = useCallback(async (friend: SyncFriend) => {
        if (!capabilities.game || !friend.playing || !friend.join || pending) return
        setPending(friend.id)
        try {
            const pick = pickFriendServer(await withPings(servers, friend.playing), friend.playing)
            if (pick.kind === 'none') {
                setStatus({ friendId: friend.id, line: pick.message, failed: true })
                return
            }
            const options = pick.withOption ? { syncJoin: syncJoinValue(friend.id, nextNonce()) } : {}
            const result = await join(pick.server, false, options)
            if (!result) {
                setStatus(null)
                return
            }
            if (result.status === 'busy') {
                setStatus({ friendId: friend.id, line: 'Another Join is still starting. Try again in a moment.', failed: true })
                return
            }
            setStatus({ friendId: friend.id, line: friendJoinLine(friend.name, friend.join, pick), failed: false })
        } finally {
            setPending(null)
        }
    }, [join, pending, servers])

    return { joinFriend, status, pending, notice, clearNotice }
}
