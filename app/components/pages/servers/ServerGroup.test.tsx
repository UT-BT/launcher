import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Server, ServerGroupBlock, ServerPlayer } from '@/app/utils/server-utils'
import { GROUP_FULL_LINE, GROUP_JOIN_HINT, GROUP_SYNC_COMMAND, ServerGroupHeading, ServerGroupServers } from './ServerGroup'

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
