import { useEffect, useState } from 'react'
import { fetchGatewayServers } from '@/app/platform'
import { pingMissing } from '@/app/components/friends/playWithGame'
import type { Server } from '@/app/utils/server-utils'

function withPings(servers: Server[], pings: ReadonlyMap<string, number>): Server[] {
    return servers.map(server => {
        const ping = pings.get(server.ip)
        return ping === undefined || server.ping !== undefined ? server : { ...server, ping }
    })
}

export function useFreshServers(seed: Server[] | null) {
    const [servers, setServers] = useState<Server[]>(seed ?? [])
    const [loading, setLoading] = useState(true)
    const [listFailed, setListFailed] = useState(false)

    useEffect(() => {
        let alive = true
        const known = new Map((seed ?? []).flatMap(server => server.ping === undefined ? [] : [[server.ip, server.ping] as const]))
        void fetchGatewayServers()
            .then(fresh => {
                if (!alive) return
                const listed = withPings(fresh, known)
                setServers(listed)
                return pingMissing(listed, pings => setServers(prev => withPings(prev, pings)), () => alive)
            })
            .catch(() => {
                if (alive) setListFailed(true)
            })
            .finally(() => {
                if (alive) setLoading(false)
            })
        return () => {
            alive = false
        }
    }, [seed])

    return { servers, loading, listFailed }
}
