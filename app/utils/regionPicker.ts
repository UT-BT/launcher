import { knownPing, regionFlagUrl, type Server } from '@/app/utils/server-utils'

export const OTHER_REGION = 'Other'

export type RegionMode = 'region' | 'server'

export interface RegionChoice {
    server: Server
}

export interface Region<T extends RegionChoice> {
    key: string
    name: string
    flag: string | null
    items: T[]
    ping: number | null
    best: T
}

const NO_FAILURES: ReadonlySet<string> = new Set()

function regionName(server: Server): string {
    const name = server.region?.trim().replace(/\s+/g, ' ')
    return name ? name : OTHER_REGION
}

export const regionKeyOf = (server: Server): string => regionName(server).toLowerCase()

export function lowestPing<T extends RegionChoice>(items: readonly T[]): T | null {
    let best: T | null = null
    let bestPing = Infinity
    for (const item of items) {
        const ping = knownPing(item.server)
        if (ping !== null && ping < bestPing) {
            best = item
            bestPing = ping
        }
    }
    return best ?? items[0] ?? null
}

const byPingThenName = <T extends RegionChoice>(a: Region<T>, b: Region<T>): number => {
    const pa = a.ping ?? Infinity
    const pb = b.ping ?? Infinity
    if (pa !== pb) return pa < pb ? -1 : 1
    return a.name.localeCompare(b.name)
}

export function regionGroups<T extends RegionChoice>(items: readonly T[], failed: ReadonlySet<string> = NO_FAILURES): Region<T>[] {
    const groups = new Map<string, { name: string; items: T[] }>()
    for (const item of items) {
        if (failed.has(item.server.id)) continue
        const name = regionName(item.server)
        const key = regionKeyOf(item.server)
        const group = groups.get(key)
        if (group) group.items.push(item)
        else groups.set(key, { name, items: [item] })
    }
    return [...groups].map(([key, { name, items: listed }]): Region<T> => {
        const best = lowestPing(listed) as T
        return {
            key,
            name,
            flag: name === OTHER_REGION ? null : regionFlagUrl(name),
            items: listed,
            ping: knownPing(best.server),
            best,
        }
    }).sort(byPingThenName)
}

export const selectedRegion = <T extends RegionChoice>(regions: readonly Region<T>[], key: string | null): Region<T> | null =>
    regions.find(region => region.key === key) ?? regions[0] ?? null

export const regionServers = <T extends RegionChoice>(region: Region<T> | null, listed?: readonly T[]): T[] => {
    if (!region) return []
    return listed ? listed.filter(item => regionKeyOf(item.server) === region.key) : region.items
}

export const selectedIn = <T extends RegionChoice>(items: readonly T[], serverId: string | null): T | null =>
    items.find(item => item.server.id === serverId) ?? lowestPing(items)

export const selectedServer = <T extends RegionChoice>(region: Region<T> | null, serverId: string | null): T | null =>
    region ? selectedIn(region.items, serverId) : null

export const pickerMode = (region: Region<RegionChoice> | null, specificIn: string | null): RegionMode =>
    specificIn !== null && region?.key === specificIn ? 'server' : 'region'

export const freeCount = (count: number): string => `${count} free`
