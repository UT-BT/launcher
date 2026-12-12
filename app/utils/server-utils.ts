import { asStringArray, type ActiveTitle, type ServerListingFields } from '@/app/utils/api'

export interface ServerPlayer {
    id: string
    name: string
    ping: number
    time: number
    team: number
    deaths: number
    is_spectator: boolean
    alias?: string | null
    active_title?: ActiveTitle | null
}

export interface Server extends ServerListingFields {
    id: string
    ip: string
    hostname: string
    hostport: number
    map_name: string
    player_count: number
    max_players: number
    spectators: number
    time_limit_minutes: number
    remaining_time_seconds: number
    goal_team_score: number
    red_team_score: number
    blue_team_score: number
    certified_records: boolean
    players: ServerPlayer[]
    ping?: number
    sync_group?: ServerSyncGroup | null
}

export interface ServerSyncGroup {
    id: number
    map_name: string
    member_count: number
}

export type ServerType = 'Certified' | 'Duel' | 'Casual'
export type ServerSortField =
    | 'type' | 'name' | 'map' | 'region' | 'ping' | 'players' | 'spectators'
export type SortDir = 'asc' | 'desc'
export type CapacityValue = 'empty' | 'full' | 'has-players'

export interface FilterState {
    types: ServerType[]
    regions: string[]
    capacity: CapacityValue[]
    favoritesOnly: boolean
    syncedOnly: boolean
    friendsOnly: boolean
}

export const DEFAULT_FILTERS: FilterState = {
    types: [],
    regions: [],
    capacity: [],
    favoritesOnly: false,
    syncedOnly: false,
    friendsOnly: false,
}

const SERVER_TYPE_VALUES = new Set<string>(['Certified', 'Duel', 'Casual'])
const CAPACITY_VALUES = new Set<string>(['empty', 'full', 'has-players'])

export function sanitizeServerFilters(v: unknown): FilterState {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { ...DEFAULT_FILTERS }
    const raw = v as Record<string, unknown>
    return {
        types: asStringArray(raw.types).filter((t): t is ServerType => SERVER_TYPE_VALUES.has(t)),
        regions: asStringArray(raw.regions),
        capacity: asStringArray(raw.capacity).filter((c): c is CapacityValue => CAPACITY_VALUES.has(c)),
        favoritesOnly: Boolean(raw.favoritesOnly),
        syncedOnly: raw.syncedOnly === true,
        friendsOnly: raw.friendsOnly === true,
    }
}

export interface ServerPresetFilters {
    filters: FilterState
    sortBy: ServerSortField
    sortDir: SortDir
}

export interface ServerPreset {
    id: string
    name: string
    filters: ServerPresetFilters
}

const TYPE_RANK: Record<ServerType, number> = {
    Certified: 0,
    Duel: 1,
    Casual: 2,
}

export const trimServerName = (originalName: string): string => {
    const match = originalName.match(/BunnyTrack\s+(.+?)\s+Server\s+(#\d+)/i)
    if (match) {
        return `${match[1]} ${match[2]}`
    }

    return originalName.replace(/^\[UTBT\.NET\]\s*-\s*/i, '').trim()
}

export const displayServerName = (server: Pick<Server, 'hostname'>): string =>
    trimServerName(server.hostname).replace(/\s*\([^)]+\)\s*$/, '')

export const isCertifiedServer = (server: Pick<Server, 'ruleset'>): boolean =>
    server.ruleset === 'certified'

export const getServerType = (server: Pick<Server, 'ruleset' | 'tournament'>): ServerType => {
    if (!isCertifiedServer(server)) return 'Casual'
    return server.tournament === true ? 'Duel' : 'Certified'
}

const compareRegions = (a: string | null, b: string | null): number => {
    if (a === b) return 0
    if (a === null) return 1
    if (b === null) return -1
    return a.localeCompare(b)
}

export const sortServers = (
    servers: Server[],
    sortBy: ServerSortField,
    sortDir: SortDir,
): Server[] => {
    const dir = sortDir === 'asc' ? 1 : -1
    return [...servers].sort((a, b) => {
        let cmp = 0
        switch (sortBy) {
            case 'type': {
                cmp = TYPE_RANK[getServerType(a)] - TYPE_RANK[getServerType(b)]
                break
            }
            case 'name':
                cmp = trimServerName(a.hostname).localeCompare(trimServerName(b.hostname))
                break
            case 'map':
                cmp = a.map_name.localeCompare(b.map_name)
                break
            case 'region':
                cmp = compareRegions(a.region, b.region)
                break
            case 'ping':
                cmp = (a.ping ?? Number.POSITIVE_INFINITY) - (b.ping ?? Number.POSITIVE_INFINITY)
                break
            case 'players':
                cmp = a.player_count - b.player_count
                if (cmp === 0) cmp = a.max_players - b.max_players
                break
            case 'spectators':
                cmp = a.spectators - b.spectators
                break
        }
        if (cmp === 0) cmp = trimServerName(a.hostname).localeCompare(trimServerName(b.hostname))
        return cmp * dir
    })
}

export const hasFriendOn = (server: Pick<Server, 'players'>, friendIds: ReadonlySet<string>): boolean =>
    server.players.some(player => friendIds.has(player.id))

export const friendsOnServer = (server: Pick<Server, 'players'>, friendNames: ReadonlyMap<string, string>): string[] => {
    const names = new Map<string, string>()
    for (const player of server.players) {
        const name = friendNames.get(player.id)
        if (name !== undefined) names.set(player.id, name)
    }
    return [...names.values()].sort((a, b) => a.localeCompare(b))
}

export const filterServers = (
    servers: Server[],
    filters: FilterState,
    favoriteServerIds: Set<string>,
    friendIds: ReadonlySet<string> | null = null,
): Server[] => {
    return servers.filter(server => {
        if (filters.types.length > 0) {
            if (!filters.types.includes(getServerType(server))) return false
        }

        if (filters.regions.length > 0) {
            if (server.region === null || !filters.regions.includes(server.region)) return false
        }

        if (filters.capacity.length > 0) {
            const isEmpty = server.player_count === 0
            const isFull = server.player_count >= server.max_players
            const hasPlayers = server.player_count > 0 && !isFull
            const matches =
                (filters.capacity.includes('empty') && isEmpty) ||
                (filters.capacity.includes('full') && isFull) ||
                (filters.capacity.includes('has-players') && hasPlayers)
            if (!matches) return false
        }

        if (filters.favoritesOnly && !favoriteServerIds.has(server.id)) {
            return false
        }

        if (filters.syncedOnly && serverSyncGroup(server) === null) {
            return false
        }

        if (filters.friendsOnly && friendIds && !hasFriendOn(server, friendIds)) {
            return false
        }

        return true
    })
}

const MAX_GROUP_MEMBERS = 64
const MAX_GROUP_MAP_NAME = 64

const isCount = (value: unknown, min: number, max: number): value is number =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max

export const serverSyncGroup = (server: Pick<Server, 'sync_group'>): ServerSyncGroup | null => {
    const raw: unknown = server.sync_group
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
    const { id, map_name, member_count } = raw as Record<string, unknown>
    if (!isCount(id, 0, Number.MAX_SAFE_INTEGER)) return null
    if (typeof map_name !== 'string' || map_name.length === 0 || map_name.length > MAX_GROUP_MAP_NAME) return null
    if (!isCount(member_count, 2, MAX_GROUP_MEMBERS)) return null
    return { id, map_name, member_count }
}

export interface ServerGroupBlock {
    id: number
    mapName: string
    memberCount: number
    members: Server[]
    listed: Server[]
}

export type ServerListEntry =
    | { kind: 'server'; server: Server }
    | { kind: 'group'; group: ServerGroupBlock }

const listedGroups = (sorted: Server[]): Map<number, ServerGroupBlock> => {
    const groups = new Map<number, ServerGroupBlock>()
    for (const server of sorted) {
        const group = serverSyncGroup(server)
        if (!group) continue
        const block = groups.get(group.id) ?? { id: group.id, mapName: group.map_name, memberCount: 0, members: [], listed: [] }
        block.listed.push(server)
        block.memberCount = Math.max(block.memberCount, group.member_count, block.listed.length)
        groups.set(group.id, block)
    }
    return groups
}

export const buildServerList = (
    servers: Server[],
    filters: FilterState,
    favoriteServerIds: Set<string>,
    sortBy: ServerSortField,
    sortDir: SortDir,
    friendIds: ReadonlySet<string> | null = null,
): ServerListEntry[] => {
    const sorted = sortServers(servers, sortBy, sortDir)
    const groups = listedGroups(sorted)
    const entries: ServerListEntry[] = []
    for (const server of filterServers(sorted, filters, favoriteServerIds, friendIds)) {
        const id = serverSyncGroup(server)?.id
        const block = id === undefined ? undefined : groups.get(id)
        if (!block) {
            entries.push({ kind: 'server', server })
            continue
        }
        if (block.members.length === 0) entries.push({ kind: 'group', group: block })
        block.members.push(server)
    }
    return entries
}

export const listedServers = (entries: ServerListEntry[]): Server[] =>
    entries.flatMap(entry => entry.kind === 'server' ? [entry.server] : entry.group.members)

export interface ServerGroupHeader {
    mapName: string | null
    players: number
    servers: number
}

export const serverGroupHeader = (group: ServerGroupBlock): ServerGroupHeader => {
    const maps = new Set(group.listed.map(server => server.map_name))
    return {
        mapName: maps.size === 1 ? [...maps][0] : null,
        players: group.listed.reduce((sum, server) => sum + server.player_count, 0),
        servers: group.memberCount,
    }
}

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`

export const serverGroupSummary = (header: ServerGroupHeader): string =>
    `${plural(header.players, 'player', 'players')} on ${plural(header.servers, 'server', 'servers')}`

export const hasFreeSlot = (server: Pick<Server, 'player_count' | 'max_players'>): boolean =>
    server.player_count < server.max_players

export const serverGroupHasFreeSlot = (group: ServerGroupBlock): boolean => group.listed.some(hasFreeSlot)

export interface SyncGroupTag {
    id: number
    memberCount: number
}

export const syncGroupsByServerId = (servers: Server[]): Map<string, SyncGroupTag> => {
    const byId = new Map<string, SyncGroupTag>()
    for (const block of listedGroups(servers).values()) {
        for (const server of block.listed) byId.set(server.id, { id: block.id, memberCount: block.memberCount })
    }
    return byId
}

export const syncGroupLabel = (tag: SyncGroupTag): string =>
    `#${tag.id} · ${plural(tag.memberCount, 'server', 'servers')}`

export const getRegionFlag = (region: string): string => {
    const normalizedRegion = region.toLowerCase().trim()

    const regionMap: Record<string, string> = {
        'united kingdom': 'gb',
        'uk': 'gb',
        'great britain': 'gb',
        'germany': 'de',
        'de': 'de',
        'poland': 'pl',
        'pl': 'pl',
        'netherlands': 'nl',
        'nl': 'nl',
        'norway': 'no',
        'no': 'no',
        'australia': 'au',
        'au': 'au',
        'united states': 'us',
        'usa': 'us',
        'us': 'us',
        'us miami': 'us',
        'brazil': 'br',
        'br': 'br',
        'hungary': 'hu',
        'hu': 'hu',
        'france': 'fr',
        'fr': 'fr',
        'spain': 'es',
        'es': 'es',
        'canada': 'ca',
        'ca': 'ca',
        'russia': 'ru',
        'ru': 'ru',
        'chile': 'cl',
        'cl': 'cl',
        'argentina': 'ar',
        'ar': 'ar',
        'sweden': 'se',
        'se': 'se',
        'finland': 'fi',
        'fi': 'fi',
        'denmark': 'dk',
        'dk': 'dk',
        'italy': 'it',
        'it': 'it',
        'belgium': 'be',
        'be': 'be',
        'middle east': 'aq'
    }

    const code = regionMap[normalizedRegion] || 'aq'
    return `https://flagcdn.com/w40/${code}.png`
}

export const getGameStatusText = (
    server: Pick<Server, 'remaining_time_seconds' | 'ruleset' | 'red_team_score' | 'blue_team_score'>,
): string => {
    const remainingTime = server.remaining_time_seconds
    if (remainingTime > 0) {
        const m = Math.floor(remainingTime / 60)
        const s = remainingTime % 60
        return `${m}:${s.toString().padStart(2, '0')} left`
    }

    if (isCertifiedServer(server)) {
        return 'Overtime'
    }

    if (server.red_team_score === server.blue_team_score) {
        return 'Overtime'
    }

    return 'Match Ended'
}
