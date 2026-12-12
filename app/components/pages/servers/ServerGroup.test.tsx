import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Server, ServerGroupBlock, ServerPlayer } from '@/app/utils/server-utils'
import type { SyncFriend } from '@/app/utils/syncMe'
import { OWN_OFF_HINT } from '@/app/utils/friendJoin'
import type { FriendJoinControl } from '@/app/components/friends/FriendBits'
import { GROUP_FULL_LINE, GROUP_JOIN_HINT, GROUP_SYNC_COMMAND, ServerGroupHeading, ServerGroupServers, joinableGroupFriends } from './ServerGroup'

function player(id: string, spectator = false): ServerPlayer {
    return { id, name: `P${id}`, ping: 50, time: 0, team: 0, deaths: 0, is_spectator: spectator }
}

function server(id: string, overrides: Partial<Server> = {}): Server {
    return {
        id,
        ip: '192.0.2.1',
        hostname: `Server ${id}`,
        hostport: 7777,
        map_name: 'CTF-BT-Same',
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

const block = (listed: Server[], memberCount = listed.length): ServerGroupBlock => ({ id: 3, mapName: 'CTF-BT-Group', memberCount, members: listed, listed })

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const summary = (markup: string) => markup.match(/<div[^>]*data-sync-group-summary[^>]*>(.*?)<\/div>/)?.[1]

describe('ServerGroupHeading', () => {
    it('leads with the map and its thumbnail when every member is on it', () => {
        const markup = renderToStaticMarkup(
            <ServerGroupHeading group={block([
                server('a', { player_count: 2, players: [player('1'), player('2')] }),
                server('b', { player_count: 1, players: [player('3')] }),
            ], 3)} />,
        )
        expect(text(markup)).toContain('Same')
        expect(text(markup)).not.toContain('Synced group')
        expect(markup).toContain('<img')
        expect(markup).toContain('aria-label="Synced group"')
        expect(summary(markup)).toBe('3 players on 3 servers')
    })

    it('reads Synced group with the group map as its thumbnail when the members are on different maps', () => {
        const markup = renderToStaticMarkup(
            <ServerGroupHeading group={block([
                server('a', { map_name: 'CTF-BT-One', player_count: 1, players: [player('1')] }),
                server('b', { map_name: 'CTF-BT-Two' }),
            ])} />,
        )
        expect(text(markup)).toContain('Synced group')
        expect(markup).toContain('<img')
        expect(markup).toContain('CTF-BT-Group')
        expect(summary(markup)).toBe('1 player on 2 servers')
    })

    it('counts players, never spectators', () => {
        const markup = renderToStaticMarkup(
            <ServerGroupHeading group={block([
                server('a', { player_count: 1, spectators: 2, players: [player('1'), player('2', true), player('3', true)] }),
                server('b', { player_count: 0, spectators: 1, players: [player('4', true)] }),
            ])} />,
        )
        expect(summary(markup)).toBe('1 player on 2 servers')
    })
})

describe('ServerGroupServers', () => {
    const join = { canJoin: () => true, onJoin: () => {} }

    it('offers Join on each member with a free slot and says joining puts you in the group', () => {
        const markup = renderToStaticMarkup(
            <ServerGroupServers
                join={join}
                group={block([
                    server('a', { hostname: 'Alpha', player_count: 12, max_players: 12 }),
                    server('b', { hostname: 'Bravo', player_count: 3, max_players: 12 }),
                ])}
            />,
        )
        expect(markup).toContain('aria-label="Join Bravo"')
        expect(markup).not.toContain('aria-label="Join Alpha"')
        expect(text(markup)).toContain(GROUP_JOIN_HINT)
        expect(text(markup)).not.toContain(GROUP_FULL_LINE)
    })

    it('gives the plain way in when every member is full', () => {
        const markup = renderToStaticMarkup(
            <ServerGroupServers
                join={join}
                group={block([
                    server('a', { player_count: 12, max_players: 12 }),
                    server('b', { player_count: 8, max_players: 8 }),
                ])}
            />,
        )
        expect(markup).not.toContain('<button')
        expect(text(markup)).toContain(`${GROUP_FULL_LINE} ${GROUP_SYNC_COMMAND.replace('<', '&lt;').replace('>', '&gt;')} .`)
        expect(text(markup)).not.toContain(GROUP_JOIN_HINT)
    })

    it('shows no Join where the platform has none', () => {
        const markup = renderToStaticMarkup(
            <ServerGroupServers join={null} group={block([server('a', { player_count: 1 })])} />,
        )
        expect(markup).not.toContain('<button')
        expect(text(markup)).toContain(GROUP_JOIN_HINT)
    })
})

describe('Join a friend in a full group', () => {
    const friend = (id: string, name: string, join: SyncFriend['join']): SyncFriend => ({
        id, name, trusts_you: false, join,
        playing: join ? { server_id: 'a', map_name: 'CTF-BT-Same', spectator: false } : null,
    })
    const friends = new Map([
        ['1', friend('1', 'Ann', 'join')],
        ['2', friend('2', 'Bob', 'ask')],
        ['3', friend('3', 'Cat', null)],
    ])
    const control = (overrides: Partial<FriendJoinControl> = {}): FriendJoinControl => ({
        ownOff: false, ready: true, pending: null, status: null, onJoin: () => undefined, ...overrides,
    })
    const full = (players: ServerPlayer[]) => block([
        server('a', { player_count: 12, max_players: 12, players: players.slice(0, 2) }),
        server('b', { player_count: 8, max_players: 8, players: players.slice(2) }),
    ])

    it('lists each friend with join set, by name', () => {
        expect(joinableGroupFriends(full([player('2'), player('3'), player('1'), player('9')]), friends).map(entry => entry.name))
            .toEqual(['Ann', 'Bob'])
    })

    it('replaces the plain line with Join or Ask when every group player is such a friend', () => {
        const markup = renderToStaticMarkup(
            <ServerGroupServers join={null} group={full([player('1'), player('2')])} friendJoin={{ friends, control: control() }} />,
        )
        expect(markup).toContain('aria-label="Join Ann"')
        expect(markup).toContain('aria-label="Ask Bob"')
        expect(text(markup)).not.toContain(GROUP_FULL_LINE)
    })

    it('keeps the plain line for the other players', () => {
        const markup = renderToStaticMarkup(
            <ServerGroupServers join={null} group={full([player('1'), player('3'), player('9')])} friendJoin={{ friends, control: control() }} />,
        )
        expect(markup).toContain('aria-label="Join Ann"')
        expect(markup).not.toContain('Cat')
        expect(text(markup)).toContain(GROUP_FULL_LINE)
    })

    it('keeps only the plain line on the web', () => {
        const markup = renderToStaticMarkup(<ServerGroupServers join={null} group={full([player('1'), player('2')])} friendJoin={null} />)
        expect(markup).not.toContain('<button')
        expect(text(markup)).toContain(GROUP_FULL_LINE)
    })

    it('disables Join and says why when your own setting is Off', () => {
        const markup = renderToStaticMarkup(
            <ServerGroupServers join={null} group={full([player('1')])} friendJoin={{ friends, control: control({ ownOff: true }) }} />,
        )
        expect(markup).toMatch(/<button[^>]*aria-label="Join Ann"[^>]*disabled=""/)
        expect(text(markup)).toContain(OWN_OFF_HINT)
    })

    it('says what happens next only in the group of the friend it is about', () => {
        const status = { friendId: '1', line: 'Joining Ann', failed: false }
        const theirs = renderToStaticMarkup(
            <ServerGroupServers join={null} group={full([player('1')])} friendJoin={{ friends, control: control({ status }) }} />,
        )
        const another = renderToStaticMarkup(
            <ServerGroupServers join={null} group={full([player('2')])} friendJoin={{ friends, control: control({ status }) }} />,
        )
        expect(text(theirs)).toContain('Joining Ann')
        expect(text(another)).not.toContain('Joining Ann')
    })

    it('leaves a group with a free slot as it was', () => {
        const markup = renderToStaticMarkup(
            <ServerGroupServers join={null} group={block([server('a', { player_count: 1, players: [player('1')] })])} friendJoin={{ friends, control: control() }} />,
        )
        expect(markup).not.toContain('Join Ann')
        expect(text(markup)).toContain(GROUP_JOIN_HINT)
    })
})
