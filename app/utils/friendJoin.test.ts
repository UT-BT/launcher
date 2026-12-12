import { describe, expect, it } from 'vitest'
import type { Server } from '@/app/utils/server-utils'
import {
    OWN_OFF_HINT, SYNC_JOIN_NONCE_MAX, createNonceSource, friendJoinLabel, friendJoinLine, pickFriendServer, syncJoinValue,
} from './friendJoin'

function server(id: string, overrides: Partial<Server> = {}): Server {
    return {
        id,
        ip: '192.0.2.1',
        hostname: `Server ${id}`,
        hostport: 7777,
        map_name: 'CTF-BT-Theirs',
        player_count: 0,
        max_players: 12,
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

const GROUP = { id: 5, map_name: 'CTF-BT-Theirs', member_count: 3 }
const OTHER_GROUP = { id: 6, map_name: 'CTF-BT-Theirs', member_count: 2 }
const PLAYING = { server_id: 'theirs', map_name: 'CTF-BT-Theirs', spectator: false }

const picked = (servers: Server[], playing = PLAYING) => {
    const pick = pickFriendServer(servers, playing)
    return pick.kind === 'server' ? `${pick.rule}:${pick.server.id}:${pick.withOption ? 'option' : 'plain'}` : pick.message
}

describe('pickFriendServer', () => {
    it('1: a server of their group with a free slot, lowest ping first, with no option', () => {
        expect(picked([
            server('theirs', { player_count: 12, sync_group: GROUP, ping: 20 }),
            server('far', { player_count: 3, sync_group: GROUP, ping: 90 }),
            server('near', { player_count: 3, sync_group: GROUP, ping: 40 }),
            server('map', { ping: 5 }),
        ])).toBe('group:near:plain')
    })

    it('1: their own server when they are in no group', () => {
        expect(picked([server('theirs', { player_count: 4, ping: 80 }), server('map', { ping: 5 })])).toBe('group:theirs:plain')
    })

    it('2: a full group falls to a free server of the same type on their map with no group, with the option', () => {
        expect(picked([
            server('theirs', { player_count: 12, sync_group: GROUP }),
            server('mate', { player_count: 12, sync_group: GROUP }),
            server('other-group', { player_count: 1, sync_group: OTHER_GROUP, ping: 5 }),
            server('casual', { ruleset: 'casual', ping: 5 }),
            server('elsewhere', { map_name: 'CTF-BT-Else', ping: 5 }),
            server('on-map', { player_count: 2, ping: 60 }),
        ])).toBe('map:on-map:option')
    })

    it('2: unknown ping sorts last among servers on their map', () => {
        expect(picked([
            server('theirs', { player_count: 12 }),
            server('unknown', { ping: undefined }),
            server('failed', { ping: 999 }),
            server('slow', { ping: 250 }),
        ])).toBe('map:slow:option')
    })

    it('2: equal pings fall back to the name, so the pick is stable', () => {
        expect(picked([
            server('theirs', { player_count: 12 }),
            server('b', { hostname: 'Bravo', ping: 50 }),
            server('a', { hostname: 'Alpha', ping: 50 }),
        ])).toBe('map:a:option')
    })

    it('3: an empty server of the same type with no group when nothing is free on their map', () => {
        expect(picked([
            server('theirs', { player_count: 12 }),
            server('full-on-map', { player_count: 12, ping: 5 }),
            server('busy', { map_name: 'CTF-BT-Else', player_count: 1, ping: 5 }),
            server('watched', { map_name: 'CTF-BT-Else', spectators: 1, ping: 5 }),
            server('grouped-empty', { map_name: 'CTF-BT-Else', sync_group: OTHER_GROUP, ping: 5 }),
            server('casual-empty', { map_name: 'CTF-BT-Else', ruleset: 'casual', ping: 5 }),
            server('duel-empty', { map_name: 'CTF-BT-Else', tournament: true, ping: 5 }),
            server('empty-slow', { map_name: 'CTF-BT-Else', ping: 120 }),
            server('empty-fast', { map_name: 'CTF-BT-Else', ping: 30 }),
        ])).toBe('empty:empty-fast:option')
    })

    it('keeps to Casual for a friend on Casual', () => {
        expect(picked([
            server('theirs', { ruleset: 'casual', player_count: 12 }),
            server('certified-empty', { map_name: 'CTF-BT-Else', ping: 5 }),
            server('casual-empty', { map_name: 'CTF-BT-Else', ruleset: 'casual', ping: 90 }),
        ])).toBe('empty:casual-empty:option')
    })

    it('skips servers in tournament mode, which never group', () => {
        expect(picked([
            server('theirs', { ruleset: 'casual', player_count: 12 }),
            server('casual-tournament', { ruleset: 'casual', tournament: true, ping: 5 }),
            server('casual-free', { ruleset: 'casual', ping: 90 }),
        ])).toBe('map:casual-free:option')
        expect(picked([server('theirs', { ruleset: 'casual', tournament: true, player_count: 12 })]))
            .toBe('No free Casual server right now. Try again in a minute.')
    })

    it('skips servers that need a password', () => {
        expect(picked([
            server('theirs', { player_count: 12 }),
            server('locked', { password_protected: true, ping: 5 }),
            server('free', { ping: 90 }),
        ])).toBe('map:free:option')
    })

    it('says so when nothing fits', () => {
        expect(picked([server('theirs', { player_count: 12 }), server('busy', { map_name: 'CTF-BT-Else', player_count: 1 })]))
            .toBe('No free Certified server right now. Try again in a minute.')
        expect(picked([server('theirs', { ruleset: 'casual', player_count: 12 })]))
            .toBe('No free Casual server right now. Try again in a minute.')
    })

    it('says so when their server is not in the list', () => {
        expect(picked([server('elsewhere')])).toBe('No free server right now. Try again in a minute.')
    })
})

describe('the join option', () => {
    it('is the friend id and a nonce', () => {
        expect(syncJoinValue('900000000000000001', 4821)).toBe('900000000000000001-4821')
        expect(syncJoinValue('42', SYNC_JOIN_NONCE_MAX)).toBe('42-999999999')
    })

    it.each([['0', 1], ['12a', 1], ['42', 0], ['42', 1_000_000_000], ['42', 1.5]])('refuses %j with nonce %j', (id, nonce) => {
        expect(() => syncJoinValue(id, nonce)).toThrow()
    })

    it('draws a fresh 1-9 digit nonce for every click', () => {
        const values = [0, 0, 0.5, 0.999999999]
        const nonces = createNonceSource(() => values.shift() ?? 0.25)
        const first = nonces()
        const second = nonces()
        expect(first).toBe(1)
        expect(second).not.toBe(first)
        expect(second).toBe(500_000_000)
        expect(nonces()).toBe(999_999_999)
        for (const nonce of [first, second]) expect(String(nonce)).toMatch(/^\d{1,9}$/)
    })

    it('never repeats one nonce twice in a row with the real source', () => {
        const nonces = createNonceSource()
        let previous = nonces()
        for (let i = 0; i < 200; i += 1) {
            const next = nonces()
            expect(next).not.toBe(previous)
            expect(next).toBeGreaterThanOrEqual(1)
            expect(next).toBeLessThanOrEqual(SYNC_JOIN_NONCE_MAX)
            previous = next
        }
    })
})

describe('what Join says', () => {
    const onMap = { kind: 'server' as const, server: server('a'), rule: 'map' as const, withOption: true }
    const inGroup = { kind: 'server' as const, server: server('a'), rule: 'group' as const, withOption: false }

    it('names the friend', () => {
        expect(friendJoinLine('Ann', 'join', onMap)).toBe('Joining Ann')
        expect(friendJoinLine('Ann', 'ask', onMap)).toBe("Asking Ann: they'll see it between runs")
        expect(friendJoinLine('Ann', 'ask', inGroup)).toBe('Joining Ann')
    })

    it('labels the button', () => {
        expect(friendJoinLabel('join')).toBe('Join')
        expect(friendJoinLabel('ask')).toBe('Ask')
        expect(OWN_OFF_HINT).toBe('Set Who can join you to anything but Off to join friends')
    })
})
