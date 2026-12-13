import { describe, expect, it } from 'vitest'
import type { Server, ServerPlayer, SyncedGroup } from '@/app/utils/server-utils'
import {
    choiceLine, createNonceSource, gameDisabledReason, groupTarget, playChoices, playSteps, playTarget, preselectedChoice,
    relationLine, rowTarget, showAllLabel, shownChoices, syncJoinValue, PICK_SHOWN,
} from './playTogether'

function player(id: string, name: string, spectator = false): ServerPlayer {
    return { id, name, alias: name, ping: 50, time: 0, team: 0, deaths: 0, is_spectator: spectator, active_title: null }
}

function server(n: number, overrides: Partial<Server> = {}): Server {
    return {
        id: `srv-${n}`,
        ip: `192.0.2.${n}`,
        hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (Germany)`,
        hostport: 7777,
        map_name: 'CTF-BT-Other',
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
        region: 'Germany',
        tournament: false,
        password_protected: false,
        players: [],
        ...overrides,
    }
}

const GROUP = { id: 9, map_name: 'CTF-BT-Their', member_count: 3 }

const theirs = server(1, { map_name: 'CTF-BT-Their', player_count: 1, players: [player('42', 'Ann')], sync_group: GROUP, ping: 30 })

const labels = (servers: Server[], from: Server | null = theirs, map = 'CTF-BT-Their') =>
    playChoices(servers, from, map).map(choice => `${choice.server.id} ${choice.mark}`)

describe('the pick', () => {
    it('lists free servers in their group first, then empty servers outside any group by ping, unknown ping last', () => {
        const servers = [
            theirs,
            server(2, { ping: 90 }),
            server(3, { ping: 999 }),
            server(4, { map_name: 'CTF-BT-Their', sync_group: GROUP, ping: 120 }),
            server(5, { map_name: 'ctf-bt-their', ping: 20 }),
            server(6, { map_name: 'CTF-BT-Their', sync_group: GROUP, ping: 60 }),
            server(7),
        ]
        expect(labels(servers)).toEqual([
            'srv-6 ready',
            'srv-4 ready',
            'srv-5 on-map',
            'srv-2 switches',
            'srv-3 switches',
            'srv-7 switches',
        ])
    })

    it('leaves out occupied, password, tournament and other-type servers, and servers in another group', () => {
        const servers = [
            theirs,
            server(2, { player_count: 1, players: [player('7', 'Bob')] }),
            server(3, { password_protected: true }),
            server(4, { tournament: true }),
            server(5, { ruleset: 'casual', max_players: 12 }),
            server(6, { sync_group: { id: 3, map_name: 'CTF-BT-Else', member_count: 2 } }),
            server(7, { spectators: 2 }),
        ]
        expect(labels(servers)).toEqual(['srv-7 switches'])
    })

    it('still lists empty servers by ping when their server is not in the list', () => {
        expect(labels([server(2, { ping: 80 }), server(3, { ping: 40 })], null)).toEqual(['srv-3 switches', 'srv-2 switches'])
    })

    it('labels each choice', () => {
        const [ready, onMap, switches] = playChoices(
            [theirs, server(2, { sync_group: GROUP, map_name: 'CTF-BT-Their' }), server(3, { map_name: 'CTF-BT-Their' }), server(4)],
            theirs,
            'CTF-BT-Their',
        )
        expect(choiceLine(ready, 'CTF-BT-Their')).toBe('Ready: already linked with their group')
        expect(choiceLine(onMap, 'CTF-BT-Their')).toBe('Already on Their')
        expect(choiceLine(switches, 'CTF-BT-Their')).toBe('Switches to Their')
    })

    it('shows five, then every free server after Show all', () => {
        const choices = playChoices([theirs, ...Array.from({ length: 8 }, (_, i) => server(i + 2, { ping: 10 + i }))], theirs, 'CTF-BT-Their')
        expect(PICK_SHOWN).toBe(5)
        expect(shownChoices(choices, false).map(choice => choice.server.id)).toEqual(['srv-2', 'srv-3', 'srv-4', 'srv-5', 'srv-6'])
        expect(shownChoices(choices, true)).toHaveLength(8)
        expect(showAllLabel(choices.length)).toBe('Show all 8 free servers')
    })

    it('keeps the selected choice shown even past the first five', () => {
        const choices = playChoices([theirs, ...Array.from({ length: 8 }, (_, i) => server(i + 2, { ping: 10 + i }))], theirs, 'CTF-BT-Their')
        expect(shownChoices(choices, false, 'srv-9').map(choice => choice.server.id)).toEqual(['srv-2', 'srv-3', 'srv-4', 'srv-5', 'srv-6', 'srv-9'])
    })

    it('preselects the lowest-ping choice, or the first when no ping is known', () => {
        const choices = playChoices(
            [theirs, server(2, { sync_group: GROUP, ping: 140 }), server(3, { ping: 25 }), server(4, { ping: 60 })],
            theirs,
            'CTF-BT-Their',
        )
        expect(preselectedChoice(choices)?.server.id).toBe('srv-3')
        const unknown = playChoices([theirs, server(2, { sync_group: GROUP }), server(3)], theirs, 'CTF-BT-Their')
        expect(preselectedChoice(unknown)?.server.id).toBe('srv-2')
        expect(preselectedChoice([])).toBeNull()
    })

    it('preselects past a server that just failed', () => {
        const choices = playChoices([theirs, server(2, { ping: 20 }), server(3, { ping: 30 })], theirs, 'CTF-BT-Their')
        expect(preselectedChoice(choices, new Set(['srv-2']))?.server.id).toBe('srv-3')
    })
})

describe('the lines', () => {
    it('tells a friend they link up without asking, and anyone else that they are asked', () => {
        expect(relationLine('Ann', true)).toBe('Friends link up without asking.')
        expect(relationLine('Bob', false)).toBe('Bob is asked first and sees it between runs.')
    })

    it('names every step, with the switch or the map already there, and the link or the ask', () => {
        expect(playSteps({ server: server(4), mapName: 'CTF-BT-Their', name: 'Ann', friend: true, gameOpen: false })).toEqual([
            'Holding DE 4 for you',
            'Switching DE 4 to Their',
            'Starting Unreal Tournament',
            'Linking up with Ann',
        ])
        expect(playSteps({ server: server(4, { map_name: 'ctf-bt-their' }), mapName: 'CTF-BT-Their', name: 'Bob', friend: false, gameOpen: false })).toEqual([
            'Holding DE 4 for you',
            'DE 4 is already on Their',
            'Starting Unreal Tournament',
            'Asking Bob to link up',
        ])
    })

    it('sends the link to the game instead of starting it when the game is already open', () => {
        const open = playSteps({ server: server(4), mapName: 'CTF-BT-Their', name: 'Ann', friend: true, gameOpen: true })
        expect(open[2]).toBe('Sending the link to Unreal Tournament')
        expect(open).not.toContain('Starting Unreal Tournament')
        expect(playSteps({ server: server(4), mapName: 'CTF-BT-Their', name: 'Ann', friend: true, gameOpen: false })[2]).toBe('Starting Unreal Tournament')
    })
})

describe('who Play together aims at', () => {
    const friends = new Set(['8'])

    it('a row aims at a friend on it first, then its first player, never a spectator or you', () => {
        const multi = server(2, {
            player_count: 3,
            max_players: 12,
            players: [player('5', 'Cid'), player('8', 'Dee'), player('9', 'Eve', true)],
        })
        expect(rowTarget(multi, friends, null)).toEqual({ id: '8', name: 'Dee', serverId: 'srv-2', mapName: 'CTF-BT-Other' })
        expect(rowTarget(multi, null, null)?.id).toBe('5')
        expect(rowTarget(server(3, { player_count: 1, players: [player('5', 'Cid')] }), null, '5')).toBeNull()
        expect(rowTarget(server(3, { spectators: 1, players: [player('9', 'Eve', true)] }), null, null)).toBeNull()
    })

    it('never aims at a player without an account id', () => {
        expect(rowTarget(server(3, { player_count: 1, players: [player('0', 'Guest')] }), null, null)).toBeNull()
        expect(rowTarget(server(3, { player_count: 1, players: [player('', 'Guest')] }), null, null)).toBeNull()
    })

    it('a group header aims at a friend in the group, else its first player', () => {
        const a = server(2, { player_count: 1, players: [player('5', 'Cid')], sync_group: GROUP })
        const b = server(3, { player_count: 1, players: [player('8', 'Dee')], sync_group: GROUP })
        const group: SyncedGroup = { id: 9, members: [a, b], listed: [a, b, server(4, { sync_group: GROUP })], servers: 3, playing: 2, free: 1, friends: 1 }
        expect(groupTarget(group, friends, null)?.id).toBe('8')
        expect(groupTarget(group, null, null)).toEqual({ id: '5', name: 'Cid', serverId: 'srv-2', mapName: 'CTF-BT-Other' })
        expect(groupTarget({ ...group, listed: [server(4, { sync_group: GROUP })] }, friends, null)).toBeNull()
    })

    it('a dock friend aims at their server and map', () => {
        expect(playTarget({ id: '8', name: 'Dee', playing: { server_id: 'srv-2', map_name: 'CTF-BT-Their', spectator: false } }))
            .toEqual({ id: '8', name: 'Dee', serverId: 'srv-2', mapName: 'CTF-BT-Their' })
        expect(playTarget({ id: '8', name: 'Dee', playing: { server_id: 'srv-2', map_name: 'CTF-BT-Their', spectator: true } })).toBeNull()
        expect(playTarget({ id: '8', name: 'Dee', playing: null })).toBeNull()
    })
})

describe('the join option and the buttons', () => {
    it('joins the other player with a fresh nonce from 1 to 999 999 999, never the same twice in a row', () => {
        const values = [0, 0, 41, 999_999_998]
        const next = createNonceSource(() => values.shift() ?? 7)
        expect(next()).toBe(1)
        expect(next()).toBe(42)
        expect(next()).toBe(999_999_999)
        expect(syncJoinValue('123456789012345678', 4821)).toBe('123456789012345678-4821')
    })

    it('says why the game cannot start', () => {
        expect(gameDisabledReason('valid')).toBeNull()
        expect(gameDisabledReason('no-install')).toBe('No valid UT99 installation found')
        expect(gameDisabledReason('unsupported')).toBe('Unsupported game version')
        expect(gameDisabledReason(null)).toBe('Checking your UT99 installation')
        expect(gameDisabledReason(undefined)).toBe('Checking your UT99 installation')
    })
})
