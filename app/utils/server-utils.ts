import { asStringArray, type ActiveTitle, type ServerListingFields } from '@/app/utils/api'
import { displayMapName } from '@/app/utils/format'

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

export interface FilterState {
    regions: string[]
    friendsOnly: boolean
    syncedOnly: boolean
    search: string
}

export const DEFAULT_FILTERS: FilterState = {
    regions: [],
    friendsOnly: false,
    syncedOnly: false,
    search: '',
}

export const SEARCH_MAX_LENGTH = 64
const MAX_SAVED_REGIONS = 32
const MAX_REGION_LENGTH = 64

export function sanitizeServerFilters(v: unknown): FilterState {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return { ...DEFAULT_FILTERS }
    const raw = v as Record<string, unknown>
    return {
        regions: [...new Set(asStringArray(raw.regions).filter(region => region.length > 0 && region.length <= MAX_REGION_LENGTH))]
            .slice(0, MAX_SAVED_REGIONS),
        friendsOnly: raw.friendsOnly === true,
        syncedOnly: raw.syncedOnly === true,
        search: typeof raw.search === 'string' ? raw.search.slice(0, SEARCH_MAX_LENGTH) : '',
    }
}

export interface ServerPresetFilters {
    filters: FilterState
}

export interface ServerPreset {
    id: string
    name: string
    filters: ServerPresetFilters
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

export const isOneSlotServer = (server: Pick<Server, 'ruleset' | 'tournament' | 'max_players'>): boolean =>
    getServerType(server) === 'Certified' && server.max_players === 1

export const serverTypeLabel = (server: Pick<Server, 'ruleset' | 'tournament' | 'max_players'>): ServerType | null =>
    isOneSlotServer(server) ? null : getServerType(server)

const REGION_CODES: Record<string, string> = {
    'united kingdom': 'UK',
    'great britain': 'UK',
    'germany': 'DE',
    'poland': 'PL',
    'netherlands': 'NL',
    'norway': 'NO',
    'australia': 'AU',
    'united states': 'US',
    'us': 'US',
    'usa': 'US',
    'brazil': 'BR',
    'hungary': 'HU',
    'france': 'FR',
    'spain': 'ES',
    'canada': 'CA',
    'russia': 'RU',
    'chile': 'CL',
    'argentina': 'AR',
    'sweden': 'SE',
    'finland': 'FI',
    'denmark': 'DK',
    'italy': 'IT',
    'belgium': 'BE',
    'middle east': 'ME',
}

const MAX_REGION_CODE = 8

export const regionCode = (region: string | null): string | null => {
    if (!region) return null
    const words = region.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length === 0) return null
    const whole = REGION_CODES[words.join(' ')]
    if (whole) return whole
    for (let split = words.length - 1; split > 0; split--) {
        const country = REGION_CODES[words.slice(0, split).join(' ')]
        if (country) return `${country}-${words.slice(split).join('').slice(0, 3).toUpperCase()}`
    }
    const code = words.length > 1 ? words.map(word => word[0]).join('') : words[0].slice(0, 3)
    return code.toUpperCase().slice(0, MAX_REGION_CODE)
}

export const serverNumber = (server: Pick<Server, 'hostname'>): string | null =>
    server.hostname.match(/#(\d{1,4})\b/)?.[1] ?? null

export const serverLabel = (server: Pick<Server, 'hostname' | 'region'>): string => {
    const code = regionCode(server.region)
    const number = serverNumber(server)
    if (code && number) return `${code} ${number}`
    return displayServerName(server)
}

export const hasFreeSlot = (server: Pick<Server, 'player_count' | 'max_players'>): boolean =>
    server.player_count < server.max_players

export const isOccupied = (server: Pick<Server, 'player_count'>): boolean => server.player_count > 0

const UNREACHABLE_PING = 999

export const knownPing = (server: Pick<Server, 'ping'>): number | null =>
    typeof server.ping === 'number' && server.ping > 0 && server.ping < UNREACHABLE_PING ? server.ping : null

export const compareByPing = (a: Server, b: Server): number => {
    const pa = knownPing(a) ?? Number.POSITIVE_INFINITY
    const pb = knownPing(b) ?? Number.POSITIVE_INFINITY
    if (pa !== pb) return pa < pb ? -1 : 1
    const byName = serverLabel(a).localeCompare(serverLabel(b))
    return byName !== 0 ? byName : a.id.localeCompare(b.id)
}

export const hasFriendOn = (server: Pick<Server, 'players'>, friendIds: ReadonlySet<string>): boolean =>
    server.players.some(player => friendIds.has(player.id))

export const searchTerm = (search: string): string => search.trim().toLowerCase().slice(0, SEARCH_MAX_LENGTH)

export const matchesSearch = (server: Server, term: string): boolean => {
    if (term.length === 0) return true
    const fields = [
        server.map_name, displayMapName(server.map_name), server.hostname, displayServerName(server), serverLabel(server),
        server.region ?? '',
        ...server.players.flatMap(player => [player.name, player.alias ?? '']),
    ]
    return fields.some(field => field.toLowerCase().includes(term))
}

export const filterServers = (
    servers: Server[],
    filters: FilterState,
    friendIds: ReadonlySet<string> | null = null,
): Server[] => {
    const term = searchTerm(filters.search)
    return servers.filter(server => {
        if (filters.regions.length > 0 && (server.region === null || !filters.regions.includes(server.region))) return false
        if (filters.syncedOnly && serverSyncGroup(server) === null) return false
        if (filters.friendsOnly && friendIds && !hasFriendOn(server, friendIds)) return false
        return matchesSearch(server, term)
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

export interface SyncedGroup {
    id: number
    members: Server[]
    listed: Server[]
    servers: number
    playing: number
    free: number
    friends: number | null
}

export type PlayingEntry =
    | { kind: 'group'; group: SyncedGroup }
    | { kind: 'server'; server: Server }

export interface ServerSections {
    playing: PlayingEntry[]
    free: Server[]
}

export type ServerSectionId = 'playing' | 'free'

export type ServerRow =
    | { kind: 'group'; group: SyncedGroup }
    | { kind: 'server'; server: Server; groupId: number | null }

const compareMembers = (a: Server, b: Server): number => {
    const occupied = Number(isOccupied(b)) - Number(isOccupied(a))
    return occupied !== 0 ? occupied : compareByPing(a, b)
}

const friendsIn = (servers: Server[], friendIds: ReadonlySet<string> | null): number | null => {
    if (!friendIds) return null
    const ids = new Set<string>()
    for (const server of servers) {
        for (const player of server.players) if (friendIds.has(player.id)) ids.add(player.id)
    }
    return ids.size
}

const listedGroups = (servers: Server[]): Map<number, { memberCount: number; listed: Server[] }> => {
    const groups = new Map<number, { memberCount: number; listed: Server[] }>()
    for (const server of servers) {
        const group = serverSyncGroup(server)
        if (!group) continue
        const block = groups.get(group.id) ?? { memberCount: 0, listed: [] }
        block.listed.push(server)
        block.memberCount = Math.max(block.memberCount, group.member_count, block.listed.length)
        groups.set(group.id, block)
    }
    return groups
}

export const buildServerSections = (
    servers: Server[],
    filters: FilterState,
    friendIds: ReadonlySet<string> | null = null,
): ServerSections => {
    const groups = listedGroups(servers)
    const shown = filterServers(servers, filters, friendIds)
    const membersById = new Map<number, Server[]>()
    const single: Server[] = []
    for (const server of shown) {
        const id = serverSyncGroup(server)?.id
        if (id === undefined) {
            single.push(server)
            continue
        }
        membersById.set(id, [...(membersById.get(id) ?? []), server])
    }
    const blocks: SyncedGroup[] = [...membersById].map(([id, members]) => {
        const { memberCount, listed } = groups.get(id)!
        return {
            id,
            members: [...members].sort(compareMembers),
            listed: [...listed].sort(compareMembers),
            servers: memberCount,
            playing: listed.reduce((sum, server) => sum + server.player_count, 0),
            free: listed.filter(hasFreeSlot).length,
            friends: friendsIn(listed, friendIds),
        }
    })
    const best = (group: SyncedGroup): Server => [...group.members].sort(compareByPing)[0]
    blocks.sort((a, b) => compareByPing(best(a), best(b)) || a.id - b.id)
    return {
        playing: [
            ...blocks.map(group => ({ kind: 'group' as const, group })),
            ...single.filter(isOccupied).sort(compareByPing).map(server => ({ kind: 'server' as const, server })),
        ],
        free: single.filter(server => !isOccupied(server)).sort(compareByPing),
    }
}

export const PLAYING_NOW = 'Playing now'

export const FREE_SECTION = 'Free'

export interface ServerTables {
    playing: ServerRow[]
    free: ServerRow[]
}

export const serverTables = (sections: ServerSections): ServerTables => ({
    playing: sections.playing.flatMap((entry): ServerRow[] => entry.kind === 'server'
        ? [{ kind: 'server', server: entry.server, groupId: null }]
        : [
            { kind: 'group', group: entry.group },
            ...entry.group.members.map((server): ServerRow => ({ kind: 'server', server, groupId: entry.group.id })),
        ]),
    free: sections.free.map((server): ServerRow => ({ kind: 'server', server, groupId: null })),
})

const playingServers = (sections: ServerSections): Server[] =>
    sections.playing.flatMap(entry => entry.kind === 'server' ? [entry.server] : entry.group.members)

export const sectionServers = (sections: ServerSections): Server[] => [...playingServers(sections), ...sections.free]

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`

export const sectionName = (section: ServerSectionId): string => section === 'playing' ? PLAYING_NOW : FREE_SECTION

export const sectionCounts = (section: ServerSectionId, sections: ServerSections): string | null => {
    if (section === 'free') return sections.free.length > 0 ? plural(sections.free.length, 'server', 'servers') : null
    const servers = playingServers(sections)
    if (servers.length === 0) return null
    const players = servers.reduce((sum, server) => sum + server.player_count, 0)
    return `${plural(players, 'player', 'players')} on ${plural(servers.length, 'server', 'servers')}`
}

export const sectionTitle = (section: ServerSectionId, sections: ServerSections): string => {
    const counts = sectionCounts(section, sections)
    return counts ? `${sectionName(section)} · ${counts}` : sectionName(section)
}

export const sectionEmptyLine = (section: ServerSectionId, filtered: boolean): string =>
    section === 'playing'
        ? filtered ? 'No servers with players match your filters.' : 'Nobody is playing right now.'
        : filtered ? 'No free servers match your filters.' : 'No free servers right now.'

export const syncedGroupCounts = (group: SyncedGroup): { servers: string; playing: string } => ({
    servers: plural(group.servers, 'server', 'servers'),
    playing: group.friends
        ? `${group.playing} playing (${plural(group.friends, 'friend', 'friends')})`
        : `${group.playing} playing`,
})

export interface SyncGroupTag {
    id: number
    memberCount: number
}

export const syncGroupsByServerId = (servers: Server[]): Map<string, SyncGroupTag> => {
    const byId = new Map<string, SyncGroupTag>()
    for (const [id, block] of listedGroups(servers)) {
        for (const server of block.listed) byId.set(server.id, { id, memberCount: block.memberCount })
    }
    return byId
}

export const syncGroupLabel = (tag: SyncGroupTag): string =>
    `#${tag.id} · ${plural(tag.memberCount, 'server', 'servers')}`

const FLAG_CODES: Record<string, string> = {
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
}

const UNKNOWN_FLAG = 'aq'

const flagUrl = (code: string): string => `https://flagcdn.com/w40/${code}.png`

export const getRegionFlag = (region: string): string =>
    flagUrl(FLAG_CODES[region.toLowerCase().trim()] ?? UNKNOWN_FLAG)

export const regionFlagCode = (region: string | null): string | null => {
    if (!region) return null
    const words = region.toLowerCase().split(/[^a-z]+/).filter(Boolean)
    for (let take = words.length; take > 0; take--) {
        const code = FLAG_CODES[words.slice(0, take).join(' ')]
        if (code) return code
    }
    return null
}

export const regionFlagUrl = (region: string | null): string | null => {
    const code = regionFlagCode(region)
    return code ? flagUrl(code) : null
}

const hostnameName = (hostname: string): string =>
    hostname
        .replace(/^\[UTBT\.NET\]\s*-\s*/i, '')
        .replace(/^BunnyTrack\s+/i, '')
        .replace(/\s*\([^)]*\)\s*$/, '')
        .trim()

export const serverFullName = (server: Pick<Server, 'hostname' | 'region'>): string => {
    const name = hostnameName(server.hostname) || displayServerName(server)
    const region = server.region?.trim()
    return region ? `${region} · ${name}` : name
}

export const SPECTATOR_BOT_ID = '1348765109580861534'

export const SPECTATOR_BOT_STREAM = 'https://twitch.tv/utbt_spectator'

export const isSpectatorBot = (player: Pick<ServerPlayer, 'id'>): boolean => player.id === SPECTATOR_BOT_ID

const playerName = (player: ServerPlayer): string => player.alias ?? player.name

export const spectatorsOf = (server: Pick<Server, 'players'>): ServerPlayer[] =>
    server.players
        .filter(player => player.is_spectator)
        .sort((a, b) => playerName(a).localeCompare(playerName(b)))
