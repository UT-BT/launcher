import { describe, expect, it } from 'vitest'
import { normaliseGatewayServers } from '@/app/platform/gateway'
import {
    DEFAULT_FILTERS,
    SEARCH_MAX_LENGTH,
    buildServerSections,
    getServerType,
    isCertifiedServer,
    isOneSlotServer,
    knownPing,
    regionCode,
    sanitizeServerFilters,
    regionFlagCode,
    regionFlagUrl,
    sectionEmptyLine,
    sectionTitle,
    serverFullName,
    serverLabel,
    serverTables,
    serverTypeLabel,
    spectatorsOf,
    isSpectatorBot,
    SPECTATOR_BOT_ID,
    syncedGroupCounts,
    serverSyncGroup,
    syncGroupLabel,
    syncGroupsByServerId,
    type FilterState,
    type Server,
    type ServerPlayer,
    type ServerRow,
} from './server-utils'

function server(id: string, overrides: Partial<Server> = {}): Server {
    return {
        id,
        ip: '192.0.2.1',
        hostname: `Server ${id}`,
        hostport: 7777,
        map_name: 'CTF-BT-Test',
        player_count: 0,
        max_players: 1,
        spectators: 0,
        time_limit_minutes: 0,
        remaining_time_seconds: 0,
        goal_team_score: 0,
        red_team_score: 0,
        blue_team_score: 0,
        certified_records: true,
        ruleset: 'certified',
        region: null,
        tournament: false,
        password_protected: false,
        players: [],
        ...overrides,
    }
}

const person = (id: string, name: string, isSpectator = false): ServerPlayer => ({
    id, name, alias: name, ping: 50, time: 0, team: 0, deaths: 0, is_spectator: isSpectator, active_title: null,
})

const busy = (id: string, playerId: string, name: string, overrides: Partial<Server> = {}): Server =>
    server(id, { player_count: 1, players: [person(playerId, name)], ...overrides })

const filters = (overrides: Partial<FilterState>): FilterState => ({ ...DEFAULT_FILTERS, ...overrides })

const synced = (id: number, memberCount = 2, mapName = 'CTF-BT-Group') => ({ id, map_name: mapName, member_count: memberCount })

const rowIds = (rows: ServerRow[]) => rows.map(row =>
    row.kind === 'group' ? `group ${row.group.id}` : row.groupId === null ? row.server.id : `  ${row.server.id}`)

const listOf = (servers: Server[], f: Partial<FilterState> = {}, friendIds: ReadonlySet<string> | null = null) => {
    const sections = buildServerSections(servers, filters(f), friendIds)
    const tables = serverTables(sections)
    return [
        ...(tables.playing.length > 0 ? ['Playing now', ...rowIds(tables.playing)] : []),
        ...(tables.free.length > 0 ? ['Free', ...rowIds(tables.free)] : []),
    ]
}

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
        expect(getServerType(server('a', { hostname: '[UTBT.NET] - BunnyTrack Certified Server #4 (US Seattle)', ruleset: 'casual' }))).toBe('Casual')
        expect(getServerType(server('b', { hostname: 'BunnyTrack Duel Server #1', ruleset: 'casual' }))).toBe('Casual')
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

describe('the server list sections', () => {
    const rows = [
        server('free-far', { ping: 120 }),
        busy('busy-far', '1', 'Ann', { ping: 90 }),
        server('free-near', { ping: 20 }),
        busy('busy-near', '2', 'Bob', { ping: 30 }),
        busy('g-a', '3', 'Cat', { ping: 80, sync_group: synced(5) }),
        server('g-b', { ping: 10, sync_group: synced(5) }),
        server('free-unknown'),
    ]

    it('lists synced groups first under Playing now, then occupied servers by ping, then Free by ping', () => {
        expect(sectionTitle('playing', buildServerSections(rows, DEFAULT_FILTERS))).toBe('Playing now · 3 players on 4 servers')
        expect(sectionTitle('free', buildServerSections(rows, DEFAULT_FILTERS))).toBe('Free · 3 servers')
        expect(listOf(rows)).toEqual([
            'Playing now', 'group 5', '  g-a', '  g-b', 'busy-near', 'busy-far',
            'Free', 'free-near', 'free-far', 'free-unknown',
        ])
    })

    it('splits the rows into two tables with no section rows', () => {
        const tables = serverTables(buildServerSections(rows, DEFAULT_FILTERS))
        expect(rowIds(tables.playing)).toEqual(['group 5', '  g-a', '  g-b', 'busy-near', 'busy-far'])
        expect(rowIds(tables.free)).toEqual(['free-near', 'free-far', 'free-unknown'])
    })

    it('titles each table with its counts, singular for one', () => {
        const one = buildServerSections([busy('a', '1', 'Ann'), server('b')], DEFAULT_FILTERS)
        expect(sectionTitle('playing', one)).toBe('Playing now · 1 player on 1 server')
        expect(sectionTitle('free', one)).toBe('Free · 1 server')
        const multi = buildServerSections([server('c', { ruleset: 'casual', max_players: 12, player_count: 5 }), busy('d', '2', 'Bob')], DEFAULT_FILTERS)
        expect(sectionTitle('playing', multi)).toBe('Playing now · 6 players on 2 servers')
    })

    it('titles an empty table by its name alone and gives it a short line', () => {
        const none = buildServerSections([], DEFAULT_FILTERS)
        expect(sectionTitle('playing', none)).toBe('Playing now')
        expect(sectionTitle('free', none)).toBe('Free')
        expect(sectionEmptyLine('playing', false)).toBe('Nobody is playing right now.')
        expect(sectionEmptyLine('free', false)).toBe('No free servers right now.')
        expect(sectionEmptyLine('playing', true)).toBe('No servers with players match your filters.')
        expect(sectionEmptyLine('free', true)).toBe('No free servers match your filters.')
    })
})

describe('a synced group block', () => {
    const friendIds = new Set(['2', '9'])
    const rows = [
        busy('a', '1', 'Ann', { ping: 70, map_name: 'CTF-BT-Alpha', region: 'Germany', sync_group: synced(3, 4, 'CTF-BT-Alpha') }),
        busy('b', '2', 'Bob', { ping: 40, map_name: 'CTF-BT-Bravo', region: 'Poland', sync_group: synced(3, 4, 'CTF-BT-Alpha') }),
        server('c', { ping: 10, region: 'Germany', sync_group: synced(3, 4, 'CTF-BT-Alpha'), players: [person('9', 'Sid', true)], spectators: 1 }),
        busy('solo', '4', 'Dan', { ping: 5 }),
    ]
    const groupOf = (f: Partial<FilterState> = {}, ids: ReadonlySet<string> | null = friendIds) => {
        const entry = buildServerSections(rows, filters(f), ids).playing.find(e => e.kind === 'group')
        if (!entry || entry.kind !== 'group') throw new Error('no group')
        return entry.group
    }

    it('counts its servers, players and friends, spectating friends included, as N playing (M friends)', () => {
        const group = groupOf()
        expect([group.servers, group.playing, group.free, group.friends]).toEqual([4, 2, 1, 2])
        expect(syncedGroupCounts(group)).toEqual({ servers: '4 servers', playing: '2 playing (2 friends)' })
    })

    it('says 1 friend for one friend, and just N playing with no friends or signed out', () => {
        expect(syncedGroupCounts(groupOf({}, new Set(['2']))).playing).toBe('2 playing (1 friend)')
        expect(syncedGroupCounts(groupOf({}, new Set())).playing).toBe('2 playing')
        expect(groupOf({}, null).friends).toBeNull()
        expect(syncedGroupCounts(groupOf({}, null))).toEqual({ servers: '4 servers', playing: '2 playing' })
    })

    it('lists occupied members first, each part by ping, and keeps every member on its own map', () => {
        expect(groupOf().members.map(m => `${m.id} ${m.map_name}`)).toEqual(['b CTF-BT-Bravo', 'a CTF-BT-Alpha', 'c CTF-BT-Test'])
    })

    it('shows only the members that pass the filters, and keeps the header counts for the whole group', () => {
        const group = groupOf({ regions: ['Germany'] })
        expect(group.members.map(m => m.id)).toEqual(['a', 'c'])
        expect(syncedGroupCounts(group)).toEqual({ servers: '4 servers', playing: '2 playing (2 friends)' })
    })

    it('drops a group none of whose members pass', () => {
        expect(listOf(rows, { search: 'Dan' })).toEqual(['Playing now', 'solo'])
    })

    it('stays in Playing now even when nobody plays on it', () => {
        const quiet = [server('x', { sync_group: synced(8) }), server('y', { sync_group: synced(8) })]
        expect(listOf(quiet)).toEqual(['Playing now', 'group 8', '  x', '  y'])
    })

    it('orders groups by their best ping', () => {
        const two = [
            busy('slow', '1', 'Ann', { ping: 90, sync_group: synced(1) }),
            busy('fast', '2', 'Bob', { ping: 15, sync_group: synced(2) }),
        ]
        expect(listOf(two)).toEqual(['Playing now', 'group 2', '  fast', 'group 1', '  slow'])
    })
})

describe('the server list filters', () => {
    const rows = [
        busy('de-ann', '1', 'AnnFox', { region: 'Germany', map_name: 'CTF-BT-Skyline', hostname: '[UTBT.NET] - BunnyTrack Certified Server #7 (Germany)' }),
        busy('pl-bob', '2', 'BobFox', { region: 'Poland', map_name: 'CTF-BT-Quarry', sync_group: synced(4) }),
        server('pl-free', { region: 'Poland', sync_group: synced(4), map_name: 'CTF-BT-Quarry' }),
        server('us-free', { region: 'US Miami', map_name: 'CTF-BT-Harbor', hostname: '[UTBT.NET] - BunnyTrack Certified Server #2 (US Miami)' }),
        server('none', { region: null, map_name: 'CTF-BT-Nowhere' }),
    ]

    it('keeps only the picked region', () => {
        expect(listOf(rows, { regions: ['Poland'] })).toEqual(['Playing now', 'group 4', '  pl-bob', '  pl-free'])
    })

    it('Synced keeps only grouped servers', () => {
        expect(listOf(rows, { syncedOnly: true })).toEqual(['Playing now', 'group 4', '  pl-bob', '  pl-free'])
    })

    it('Friends playing keeps only servers with a friend on them, and does nothing signed out', () => {
        expect(listOf(rows, { friendsOnly: true }, new Set(['1']))).toEqual(['Playing now', 'de-ann'])
        expect(listOf(rows, { friendsOnly: true }, new Set())).toEqual([])
        expect(listOf(rows, { friendsOnly: true }, null)).toEqual(listOf(rows))
    })

    it('one search matches maps, servers and players, ignoring case', () => {
        expect(listOf(rows, { search: 'harbor' })).toEqual(['Free', 'us-free'])
        expect(listOf(rows, { search: '  DE 7 ' })).toEqual(['Playing now', 'de-ann'])
        expect(listOf(rows, { search: 'us-mia' })).toEqual(['Free', 'us-free'])
        expect(listOf(rows, { search: 'bobfox' })).toEqual(['Playing now', 'group 4', '  pl-bob'])
        expect(listOf(rows, { search: 'nothing like it' })).toEqual([])
    })

    it('combines every filter', () => {
        expect(listOf(rows, { regions: ['Poland'], search: 'quarry', syncedOnly: true }, new Set(['2']))).toEqual(
            ['Playing now', 'group 4', '  pl-bob', '  pl-free'])
        expect(listOf(rows, { regions: ['Poland'], friendsOnly: true }, new Set(['2']))).toEqual(['Playing now', 'group 4', '  pl-bob'])
    })
})

describe('saved filters', () => {
    it('starts with every filter off', () => {
        expect(DEFAULT_FILTERS).toEqual({ regions: [], friendsOnly: false, syncedOnly: false, search: '' })
        expect(sanitizeServerFilters(undefined)).toEqual(DEFAULT_FILTERS)
        expect(sanitizeServerFilters([])).toEqual(DEFAULT_FILTERS)
    })

    it('loads an old saved state: the type, capacity and favorites filters drop, regions and toggles stay', () => {
        const old = {
            types: ['Certified', 'Unknown'], regions: ['Germany', 'Poland'], capacity: ['has-players'],
            favoritesOnly: true, syncedOnly: true, friendsOnly: true,
        }
        expect(sanitizeServerFilters(old)).toEqual({ regions: ['Germany', 'Poland'], friendsOnly: true, syncedOnly: true, search: '' })
        expect(sanitizeServerFilters({ types: ['Duel'] })).toEqual(DEFAULT_FILTERS)
    })

    it('reads the toggles only when they are exactly on', () => {
        expect(sanitizeServerFilters({ syncedOnly: 'yes', friendsOnly: 1 })).toEqual(DEFAULT_FILTERS)
    })

    it('bounds the search and the regions', () => {
        expect(sanitizeServerFilters({ search: 'x'.repeat(500) }).search).toHaveLength(SEARCH_MAX_LENGTH)
        expect(sanitizeServerFilters({ search: 7 }).search).toBe('')
        const regions = sanitizeServerFilters({ regions: ['', 'y'.repeat(65), 'Germany', 'Germany', 3, ...Array.from({ length: 40 }, (_, i) => `R${i}`)] }).regions
        expect(regions[0]).toBe('Germany')
        expect(regions).toHaveLength(32)
    })
})

describe('server labels', () => {
    it('names a server by its region code and number', () => {
        const label = (hostname: string, region: string | null) => serverLabel(server('a', { hostname, region }))
        expect(label('[UTBT.NET] - BunnyTrack Certified Server #7 (Germany)', 'Germany')).toBe('DE 7')
        expect(label('[UTBT.NET] - BunnyTrack Certified Server #3 (United Kingdom)', 'United Kingdom')).toBe('UK 3')
        expect(label('[UTBT.NET] - BunnyTrack Certified Server #2 (US Miami)', 'US Miami')).toBe('US-MIA 2')
        expect(label('[UTBT.NET] - BunnyTrack Certified Server #1 (United States)', 'United States')).toBe('US 1')
        expect(label('[UTBT.NET] - BunnyTrack Certified Server #5 (United Kingdom London)', 'United Kingdom London')).toBe('UK-LON 5')
        expect(label('[UTBT.NET] - BunnyTrack Certified Server #4 (Atlantis)', 'Atlantis')).toBe('ATL 4')
        expect(label('[UTBT.NET] - BunnyTrack Certified Server #4 (New Zone)', 'New Zone')).toBe('NZ 4')
    })

    it('falls back to the short server name without a region or number', () => {
        expect(serverLabel(server('a', { hostname: '[UTBT.NET] - BunnyTrack Certified Server #7 (Germany)', region: null }))).toBe('Certified #7')
        expect(serverLabel(server('a', { hostname: 'Somebody Else', region: 'Germany' }))).toBe('Somebody Else')
        expect(regionCode('')).toBeNull()
    })

    it('labels the type only on servers that are not one-slot certified', () => {
        expect(serverTypeLabel(server('a'))).toBeNull()
        expect(isOneSlotServer(server('a'))).toBe(true)
        expect(serverTypeLabel(server('a', { max_players: 4 }))).toBe('Certified')
        expect(serverTypeLabel(server('a', { tournament: true, max_players: 2 }))).toBe('Duel')
        expect(serverTypeLabel(server('a', { ruleset: 'casual', max_players: 1 }))).toBe('Casual')
    })

    it('reads a failed or missing ping as unknown and lists it last', () => {
        expect([undefined, 0, 999, 45].map(ping => knownPing({ ping }))).toEqual([null, null, null, 45])
        const rows = [server('timeout', { ping: 999 }), server('none'), server('near', { ping: 45 })]
        expect(listOf(rows)).toEqual(['Free', 'near', 'none', 'timeout'])
    })
})

describe('server flags and full names', () => {
    const certified = (number: number, region: string | null) =>
        server('a', { hostname: `[UTBT.NET] - BunnyTrack Certified Server #${number} (${region ?? 'Nowhere'})`, region })

    it('gives a known region its flag image, also with a city after the country', () => {
        expect(regionFlagUrl('Germany')).toBe('https://flagcdn.com/w40/de.png')
        expect(regionFlagUrl('United Kingdom')).toBe('https://flagcdn.com/w40/gb.png')
        expect(regionFlagCode('US Miami')).toBe('us')
        expect(regionFlagCode('United States, Miami')).toBe('us')
        expect(regionFlagCode('United Kingdom London')).toBe('gb')
        expect(regionFlagCode('  poland ')).toBe('pl')
    })

    it('gives no flag for an unknown, empty or non-country region', () => {
        expect(regionFlagUrl('Atlantis')).toBeNull()
        expect(regionFlagUrl('Middle East')).toBeNull()
        expect(regionFlagUrl('')).toBeNull()
        expect(regionFlagUrl(null)).toBeNull()
    })

    it('names a server in full by its region and its name from the hostname', () => {
        expect(serverFullName(certified(1, 'Germany'))).toBe('Germany · Certified Server #1')
        expect(serverFullName(certified(2, 'United States, Miami'))).toBe('United States, Miami · Certified Server #2')
        expect(serverFullName(server('a', { hostname: '[UTBT.NET] - BunnyTrack Duel Server #3 (Poland)', region: 'Poland' }))).toBe('Poland · Duel Server #3')
        expect(serverFullName(certified(4, null))).toBe('Certified Server #4')
        expect(serverFullName(server('a', { hostname: 'Somebody Else', region: 'Germany' }))).toBe('Germany · Somebody Else')
    })
})

describe('spectators', () => {
    it('lists the spectators by name, never the players, the bot included', () => {
        const watched = server('a', {
            player_count: 1, spectators: 3,
            players: [person('1', 'Runner'), person('3', 'zed', true), person(SPECTATOR_BOT_ID, 'UTBT Spectator', true), person('2', 'Amy', true)],
        })
        expect(spectatorsOf(watched).map(player => player.name)).toEqual(['Amy', 'UTBT Spectator', 'zed'])
        expect(spectatorsOf(watched).filter(isSpectatorBot).map(player => player.id)).toEqual([SPECTATOR_BOT_ID])
        expect(spectatorsOf(server('b'))).toEqual([])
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
