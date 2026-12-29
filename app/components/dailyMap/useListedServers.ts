import { useEffect, useState } from 'react'
import { fetchGatewayServers } from '@/app/platform'
import { createPoller } from '@/app/utils/poller'
import type { Server } from '@/app/utils/server-utils'

export interface ListedServers {
    servers: Server[]
    settled: boolean
}

export function useListedServers(active: boolean, refreshMs: number): ListedServers {
    const [servers, setServers] = useState<Server[]>([])
    const [settled, setSettled] = useState(false)

    useEffect(() => {
        if (!active) return undefined
        const poller = createPoller({
            poll: async signal => {
                const listed = await fetchGatewayServers()
                if (!signal.aborted) setServers(listed)
            },
            intervalMs: () => refreshMs,
            onSettled: () => setSettled(true),
        })
        poller.start()
        return poller.stop
    }, [active, refreshMs])

    return { servers, settled }
}
