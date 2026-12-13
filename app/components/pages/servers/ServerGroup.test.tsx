import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Server, SyncedGroup } from '@/app/utils/server-utils'
import { SyncedGroupHeader } from './ServerGroup'

function server(id: string, mapName: string): Server {
    return {
        id,
        ip: '192.0.2.1',
        hostname: `Server ${id}`,
        hostport: 7777,
        map_name: mapName,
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
    }
}

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const group = (friends: number | null): SyncedGroup => {
    const listed = [server('a', 'CTF-BT-Same'), server('b', 'CTF-BT-Same')]
    return { id: 3, members: listed, listed, servers: 3, playing: 2, free: 1, friends }
}

describe('the synced group header', () => {
    it('says Synced group with its servers, playing, free and friends counts', () => {
        expect(text(renderToStaticMarkup(<SyncedGroupHeader group={group(1)} />))).toBe('Synced group 3 servers 2 playing 1 free 1 friend')
    })

    it('leaves the friends count out signed out', () => {
        expect(text(renderToStaticMarkup(<SyncedGroupHeader group={group(null)} />))).toBe('Synced group 3 servers 2 playing 1 free')
    })

    it('never shows a map, even when every member is on one', () => {
        const markup = renderToStaticMarkup(<SyncedGroupHeader group={group(0)} />)
        expect(markup).not.toContain('<img')
        expect(markup).not.toContain('Same')
    })
})
