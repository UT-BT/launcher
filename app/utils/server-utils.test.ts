import { describe, expect, it } from 'vitest'
import { normaliseGatewayServers } from '@/app/platform/gateway'
import {
    DEFAULT_FILTERS,
    buildServerList,
    filterServers,
    friendsOnServer,
    getGameStatusText,
    getServerType,
    isCertifiedServer,
    sanitizeServerFilters,
    serverGroupHasFreeSlot,
    serverGroupHeader,
    serverGroupSummary,
    serverSyncGroup,
    sortServers,
    syncGroupLabel,
    syncGroupsByServerId,
    type FilterState,
    type Server,
    type ServerGroupBlock,
    type ServerListEntry,
    type ServerSortField,
    type SortDir,
} from './server-utils'

function server(id: string, overrides: Partial<Server> = {}): Server {
    return {
        id,
        ip: '192.0.2.1',
        hostname: `Server ${id}`,
        hostport: 7777,
        map_name: 'CTF-BT-Test',
        player_count: 0,
        max_players: 12,
        spectators: 0,
        time_limit_minutes: 0,
        remaining_time_seconds: 0,
        goal_team_score: 0,
        red_team_score: 0,
        blue_team_score: 0,
        certified_records: false,
        ruleset: 'casual',
        region: null,
        tournament: null,
        password_protected: null,
        players: [],
        ...overrides,
    }
}

const filters = (overrides: Partial<FilterState>): FilterState => ({ ...DEFAULT_FILTERS, ...overrides })

const ids = (servers: Server[]) => servers.map(row => row.id)

describe('getServerType', () => {
    it('is Duel for a certified server in tournament mode', () => {
        expect(getServerType(server('a', { ruleset: 'certified', tournament: true }))).toBe('Duel')
    })

    it('is Certified for a certified server outside tournament mode', () => {
        expect(getServerType(server('a', { ruleset: 'certified', tournament: false }))).toBe('Certified')
        expect(getServerType(server('b', { ruleset: 'certified', tournament: null }))).toBe('Certified')
    })

    it('is Casual for a casual server, even in tournament mode', () => {
        expect(getServerType(server('a', { ruleset: 'casual' }))).toBe('Casual')
        expect(getServerType(server('b', { ruleset: 'casual', tournament: true }))).toBe('Casual')
    })

    it('is Casual for a row from a gateway without the fields', () => {
        const [row] = normaliseGatewayServers([{ id: 'old', hostname: '[UTBT.NET] - BunnyTrack Certified Server #1 (Germany)', certified_records: true }])
        expect(getServerType(row)).toBe('Casual')
        expect(row.region).toBeNull()
        expect(row.password_protected).toBeNull()
    })

    it('ignores the name: a casual server named Certified or Duel is Casual', () => {
        expect(getServerType(server('a', { hostname: '[UTBT.NET] - BunnyTrack Certified Server #4 (US Seattle)' }))).toBe('Casual')
        expect(getServerType(server('b', { hostname: 'BunnyTrack Duel Server #1' }))).toBe('Casual')
    })

    it('ignores the name: a certified server named Casual is Certified', () => {
        expect(getServerType(server('a', { hostname: 'BunnyTrack Casual Server #1', ruleset: 'certified' }))).toBe('Certified')
    })
})

describe('isCertifiedServer', () => {
    it('reads the ruleset, not certified_records', () => {
        expect(isCertifiedServer(server('a', { ruleset: 'certified', certified_records: false }))).toBe(true)
        expect(isCertifiedServer(server('b', { ruleset: 'casual', certified_records: true }))).toBe(false)
    })
})

describe('getGameStatusText', () => {
    it('shows the time left while the match runs', () => {
        expect(getGameStatusText(server('a', { remaining_time_seconds: 125 }))).toBe('2:05 left')
    })

    it('is Overtime on a certified server once time runs out, whatever the score', () => {
        expect(getGameStatusText(server('a', { ruleset: 'certified', red_team_score: 2, blue_team_score: 1 }))).toBe('Overtime')
    })

    it('is Overtime on a casual server with a tied score, and Match Ended otherwise', () => {
        expect(getGameStatusText(server('a', { red_team_score: 1, blue_team_score: 1 }))).toBe('Overtime')
        expect(getGameStatusText(server('b', { red_team_score: 2, blue_team_score: 1 }))).toBe('Match Ended')
    })

    it('takes the certified state from the ruleset, not certified_records', () => {
        expect(getGameStatusText(server('a', { certified_records: true, red_team_score: 2, blue_team_score: 1 }))).toBe('Match Ended')
    })
})

describe('sortServers', () => {
    const rows = [
        server('casual', { ruleset: 'casual', region: 'Germany', hostname: 'BunnyTrack Certified Server #9' }),
        server('duel', { ruleset: 'certified', tournament: true, region: 'United Kingdom', hostname: 'Alpha' }),
        server('certified', { ruleset: 'certified', tournament: false, region: 'Australia', hostname: 'BunnyTrack Casual Server #1' }),
        server('none', { region: null, hostname: 'Zulu' }),
    ]

    it('sorts by type from the fields: Certified, Duel, then Casual', () => {
        expect(ids(sortServers(rows, 'type', 'asc'))).toEqual(['certified', 'duel', 'casual', 'none'])
        expect(ids(sortServers(rows, 'type', 'desc'))).toEqual(['none', 'casual', 'duel', 'certified'])
    })

    it('sorts by the region field, with no region last', () => {
        expect(ids(sortServers(rows, 'region', 'asc'))).toEqual(['certified', 'casual', 'duel', 'none'])
    })

    it('does not read the region from the name', () => {
        const named = [
            server('a', { hostname: 'Server (Australia)', region: 'Norway' }),
            server('b', { hostname: 'Server (Norway)', region: 'Australia' }),
        ]
        expect(ids(sortServers(named, 'region', 'asc'))).toEqual(['b', 'a'])
    })
})

describe('filterServers', () => {
    const rows = [
        server('casual', { ruleset: 'casual', region: 'Germany', hostname: 'BunnyTrack Certified Server #1 (Germany)' }),
        server('duel', { ruleset: 'certified', tournament: true, region: 'Germany' }),
        server('certified', { ruleset: 'certified', region: 'Australia', hostname: 'BunnyTrack Casual Server #1 (Germany)' }),
        server('none', { region: null, hostname: 'Server (Germany)' }),
    ]

    it('filters by type from the fields', () => {
        expect(ids(filterServers(rows, filters({ types: ['Certified'] }), new Set()))).toEqual(['certified'])
        expect(ids(filterServers(rows, filters({ types: ['Duel'] }), new Set()))).toEqual(['duel'])
        expect(ids(filterServers(rows, filters({ types: ['Casual'] }), new Set()))).toEqual(['casual', 'none'])
    })

    it('filters by the region field, never by the name', () => {
        expect(ids(filterServers(rows, filters({ regions: ['Germany'] }), new Set()))).toEqual(['casual', 'duel'])
        expect(ids(filterServers(rows, filters({ regions: ['Australia'] }), new Set()))).toEqual(['certified'])
    })

    it('combines type and region', () => {
        expect(ids(filterServers(rows, filters({ types: ['Certified', 'Duel'], regions: ['Germany'] }), new Set()))).toEqual(['duel'])
    })
})

describe('sanitizeServerFilters', () => {
    it('drops the retired Unknown type from stored filters', () => {
        expect(sanitizeServerFilters({ types: ['Unknown', 'Duel'] }).types).toEqual(['Duel'])
    })
})

const synced = (id: number, memberCount = 2, mapName = 'CTF-BT-Group') => ({ id, map_name: mapName, member_count: memberCount })

const entryIds = (entries: ServerListEntry[]) => entries.map(entry =>
    entry.kind === 'server' ? entry.server.id : `group ${entry.group.id}: ${ids(entry.group.members).join(',')}`)

const groupOf = (entries: ServerListEntry[], id: number): ServerGroupBlock => {
    const entry = entries.find(e => e.kind === 'group' && e.group.id === id)
    if (!entry || entry.kind !== 'group') throw new Error(`no group ${id}`)
    return entry.group
}

const SORT_FIELDS: ServerSortField[] = ['type', 'name', 'map', 'region', 'ping', 'players', 'spectators']
const SORT_DIRS: SortDir[] = ['asc', 'desc']

describe('serverSyncGroup', () => {
    it('reads a missing or null field as no group', () => {
        expect(serverSyncGroup(server('a'))).toBeNull()
        expect(serverSyncGroup(server('a', { sync_group: null }))).toBeNull()
    })

    it('keeps a well-formed group', () => {
        expect(serverSyncGroup(server('a', { sync_group: synced(7, 3) }))).toEqual(synced(7, 3))
    })

    it('reads a malformed field as no group', () => {
        const bad: unknown[] = [
            'group', 7, [], {},
            { id: '7', map_name: 'CTF-BT-A', member_count: 2 },
            { id: -1, map_name: 'CTF-BT-A', member_count: 2 },
            { id: 1.5, map_name: 'CTF-BT-A', member_count: 2 },
            { id: 7, map_name: '', member_count: 2 },
            { id: 7, map_name: 'x'.repeat(65), member_count: 2 },
            { id: 7, map_name: 'CTF-BT-A', member_count: true },
            { id: 7, map_name: 'CTF-BT-A', member_count: 65 },
        ]
        for (const value of bad) {
            expect(serverSyncGroup(server('a', { sync_group: value as Server['sync_group'] }))).toBeNull()
        }
    })

    it('treats a group of one as no group', () => {
        expect(serverSyncGroup(server('a', { sync_group: synced(7, 1) }))).toBeNull()
    })

    it('passes the field through the gateway normalisation, and reads an old row without it as no group', () => {
        const [withGroup, old] = normaliseGatewayServers([
            { id: 'a', hostname: 'A', sync_group: synced(4, 2) },
            { id: 'b', hostname: 'B' },
        ])
        expect(serverSyncGroup(withGroup)).toEqual(synced(4, 2))
        expect(serverSyncGroup(old)).toBeNull()
    })
})

describe('buildServerList', () => {
    const rows = [
        server('solo-busy', { player_count: 6, hostname: 'Solo Busy', map_name: 'CTF-BT-Solo' }),
        server('g1-a', { player_count: 1, hostname: 'Group A', sync_group: synced(1, 3) }),
        server('solo-quiet', { player_count: 0, hostname: 'Solo Quiet', map_name: 'CTF-BT-Quiet' }),
        server('g1-b', { player_count: 9, hostname: 'Group B', sync_group: synced(1, 3), ping: 40 }),
        server('g2-a', { player_count: 3, hostname: 'Other A', sync_group: synced(2, 2, 'CTF-BT-Two'), map_name: 'CTF-BT-Two' }),
        server('g2-b', { player_count: 2, hostname: 'Other B', sync_group: synced(2, 2, 'CTF-BT-Two'), map_name: 'CTF-BT-Two', ruleset: 'certified' }),
    ]

    const build = (sortBy: ServerSortField, sortDir: SortDir, f: Partial<FilterState> = {}, favorites: string[] = []) =>
        buildServerList(rows, filters(f), new Set(favorites), sortBy, sortDir)

    it('puts the members of one group into one block', () => {
        const list = build('players', 'desc')
        expect(entryIds(list)).toEqual(['group 1: g1-b,g1-a', 'solo-busy', 'group 2: g2-a,g2-b', 'solo-quiet'])
    })

    it('keeps every block together under every sort field and direction', () => {
        for (const field of SORT_FIELDS) {
            for (const dir of SORT_DIRS) {
                const list = build(field, dir)
                const flat = list.flatMap(entry => entry.kind === 'server' ? [entry.server] : entry.group.members)
                expect(flat).toHaveLength(rows.length)
                const groups = list.filter(entry => entry.kind === 'group')
                expect(groups).toHaveLength(2)
                for (const entry of list) {
                    if (entry.kind === 'server') expect(serverSyncGroup(entry.server)).toBeNull()
                }
            }
        }
    })

    it('ranks a block by its best member, and sorts members by the same rule', () => {
        for (const field of SORT_FIELDS) {
            for (const dir of SORT_DIRS) {
                const sorted = sortServers(rows, field, dir)
                const list = build(field, dir)
                const firstSeen = (id: string) => sorted.findIndex(row => row.id === id)
                const position = (entry: ServerListEntry) => entry.kind === 'server'
                    ? firstSeen(entry.server.id)
                    : Math.min(...entry.group.members.map(member => firstSeen(member.id)))
                const positions = list.map(position)
                expect(positions).toEqual([...positions].sort((a, b) => a - b))
                for (const entry of list) {
                    if (entry.kind !== 'group') continue
                    expect(ids(entry.group.members)).toEqual(ids(sorted.filter(row => serverSyncGroup(row)?.id === entry.group.id)))
                }
            }
        }
    })

    it('sorts ungrouped servers as today', () => {
        const list = build('name', 'asc')
        const solos = list.flatMap(entry => entry.kind === 'server' ? [entry.server.id] : [])
        expect(solos).toEqual(['solo-busy', 'solo-quiet'])
        expect(entryIds(list)).toEqual(['group 1: g1-a,g1-b', 'group 2: g2-a,g2-b', 'solo-busy', 'solo-quiet'])
    })

    it('shows only grouped servers under the Synced filter', () => {
        expect(entryIds(build('players', 'desc', { syncedOnly: true }))).toEqual(['group 1: g1-b,g1-a', 'group 2: g2-a,g2-b'])
    })

    it('drops a group whose members all fail the filters', () => {
        expect(entryIds(build('players', 'desc', { favoritesOnly: true }, ['solo-quiet']))).toEqual(['solo-quiet'])
    })

    it('shows a partly filtered group with its header and the members that pass', () => {
        const list = build('players', 'desc', { types: ['Certified'] })
        expect(entryIds(list)).toEqual(['group 2: g2-b'])
        const group = groupOf(list, 2)
        expect(ids(group.listed)).toEqual(['g2-a', 'g2-b'])
        expect(group.memberCount).toBe(2)
    })

    it('counts a group at least as many servers as are listed', () => {
        const short = [
            server('a', { sync_group: synced(5, 2) }),
            server('b', { sync_group: synced(5, 2) }),
            server('c', { sync_group: synced(5, 2) }),
        ]
        const list = buildServerList(short, DEFAULT_FILTERS, new Set(), 'name', 'asc')
        expect(groupOf(list, 5).memberCount).toBe(3)
    })

    it('reads servers with no field as ungrouped, exactly as before', () => {
        const plain = rows.map(row => server(row.id, { ...row, sync_group: undefined }))
        const list = buildServerList(plain, DEFAULT_FILTERS, new Set(), 'players', 'desc')
        expect(list.every(entry => entry.kind === 'server')).toBe(true)
        expect(list.map(entry => entry.kind === 'server' ? entry.server.id : '')).toEqual(ids(sortServers(plain, 'players', 'desc')))
    })
})

describe('serverGroupHeader', () => {
    const block = (members: Server[], memberCount = members.length): ServerGroupBlock => ({ id: 1, mapName: 'CTF-BT-Group', memberCount, members, listed: members })

    it('names the map when every listed member is on it', () => {
        const header = serverGroupHeader(block([
            server('a', { map_name: 'CTF-BT-Same', player_count: 2 }),
            server('b', { map_name: 'CTF-BT-Same', player_count: 3 }),
        ], 3))
        expect(header).toEqual({ mapName: 'CTF-BT-Same', players: 5, servers: 3 })
        expect(serverGroupSummary(header)).toBe('5 players on 3 servers')
    })

    it('has no map when the members are on different maps', () => {
        const header = serverGroupHeader(block([
            server('a', { map_name: 'CTF-BT-One', player_count: 1 }),
            server('b', { map_name: 'CTF-BT-Two', player_count: 0 }),
        ]))
        expect(header.mapName).toBeNull()
        expect(serverGroupSummary(header)).toBe('1 player on 2 servers')
    })

    it('counts players only, never spectators', () => {
        const header = serverGroupHeader(block([
            server('a', { player_count: 1, spectators: 4, players: [
                { id: '1', name: 'P', ping: 0, time: 0, team: 0, deaths: 0, is_spectator: false },
                { id: '2', name: 'S', ping: 0, time: 0, team: 0, deaths: 0, is_spectator: true },
            ] }),
            server('b', { player_count: 0, spectators: 2 }),
        ]))
        expect(header.players).toBe(1)
    })

    it('counts every listed member, also those the filters hide', () => {
        const shown = server('a', { player_count: 1 })
        const hidden = server('b', { player_count: 4, map_name: 'CTF-BT-Other' })
        const header = serverGroupHeader({ id: 1, mapName: 'CTF-BT-Group', memberCount: 2, members: [shown], listed: [shown, hidden] })
        expect(header).toEqual({ mapName: null, players: 5, servers: 2 })
    })
})

describe('serverGroupHasFreeSlot', () => {
    it('is true when any listed member has a free player slot', () => {
        const full = server('a', { player_count: 12, max_players: 12 })
        const free = server('b', { player_count: 3, max_players: 12 })
        expect(serverGroupHasFreeSlot({ id: 1, mapName: 'CTF-BT-Group', memberCount: 2, members: [full], listed: [full, free] })).toBe(true)
        expect(serverGroupHasFreeSlot({ id: 1, mapName: 'CTF-BT-Group', memberCount: 2, members: [full], listed: [full] })).toBe(false)
    })
})

describe('Server Operations group label', () => {
    it('labels each grouped server with its group and member count, the same within one group', () => {
        const byId = syncGroupsByServerId([
            server('a', { sync_group: synced(12, 3) }),
            server('b', { sync_group: synced(12, 3) }),
            server('c', { sync_group: synced(4, 2) }),
            server('d'),
            server('e', { sync_group: synced(9, 1) }),
        ])
        expect(syncGroupLabel(byId.get('a')!)).toBe('#12 · 3 servers')
        expect(syncGroupLabel(byId.get('b')!)).toBe('#12 · 3 servers')
        expect(syncGroupLabel(byId.get('c')!)).toBe('#4 · 2 servers')
        expect(byId.has('d')).toBe(false)
        expect(byId.has('e')).toBe(false)
    })
})

describe('sanitizeServerFilters with the Synced filter', () => {
    it('keeps the Synced filter', () => {
        expect(sanitizeServerFilters({ syncedOnly: true }).syncedOnly).toBe(true)
    })

    it('loads an old saved state without it as off', () => {
        const old = { types: ['Duel'], regions: ['Germany'], capacity: ['full'], favoritesOnly: true }
        expect(sanitizeServerFilters(old)).toEqual({ ...old, syncedOnly: false, friendsOnly: false })
    })

    it('starts off by default', () => {
        expect(DEFAULT_FILTERS.syncedOnly).toBe(false)
    })
})

describe('the Friends filter and marker', () => {
    const person = (id: string, isSpectator = false) => ({ id, name: `P${id}`, ping: 50, time: 0, team: 0, deaths: 0, is_spectator: isSpectator })
    const rows = [
        server('ann', { players: [person('11'), person('99')] }),
        server('watching', { players: [person('12', true)] }),
        server('strangers', { players: [person('99')] }),
        server('empty'),
    ]
    const friendIds = new Set(['11', '12'])

    it('keeps only servers with a friend on them, spectating included', () => {
        expect(ids(filterServers(rows, filters({ friendsOnly: true }), new Set(), friendIds))).toEqual(['ann', 'watching'])
    })

    it('does nothing signed out, even when a saved state has it on', () => {
        expect(ids(filterServers(rows, filters({ friendsOnly: true }), new Set(), null))).toEqual(['ann', 'watching', 'strangers', 'empty'])
    })

    it('reaches grouped lists too', () => {
        const entries = buildServerList(rows, filters({ friendsOnly: true }), new Set(), 'name', 'asc', friendIds)
        expect(entries.map(entry => entry.kind === 'server' ? entry.server.id : `group ${entry.group.id}`)).toEqual(['ann', 'watching'])
    })

    it('names the friends on a server, sorted, each once', () => {
        const names = new Map([['11', 'Zed'], ['12', 'Amy']])
        const busy = server('busy', { players: [person('11'), person('12', true), person('11')] })
        expect(friendsOnServer(busy, names)).toEqual(['Amy', 'Zed'])
        expect(friendsOnServer(rows[2], names)).toEqual([])
    })

    it('keeps the Friends filter in saved state and loads old state with it off', () => {
        expect(sanitizeServerFilters({ friendsOnly: true }).friendsOnly).toBe(true)
        expect(sanitizeServerFilters({ friendsOnly: 'yes' }).friendsOnly).toBe(false)
        expect(sanitizeServerFilters({ types: ['Duel'], syncedOnly: true }).friendsOnly).toBe(false)
        expect(DEFAULT_FILTERS.friendsOnly).toBe(false)
    })
})
