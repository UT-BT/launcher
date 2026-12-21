import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Server, SyncedGroup } from '@/app/utils/server-utils'
import { SyncedGroupCounts, SyncedGroupHeader } from './ServerGroup'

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
        sync_ready: false,
        players: [],
    }
}

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const group = (friends: number | null): SyncedGroup => {
    const listed = [server('a', 'CTF-BT-Same'), server('b', 'CTF-BT-Same')]
    return { id: 3, members: listed, listed, servers: 3, playing: 2, free: 1, friends }
}

describe('the synced group header', () => {
    it('says Synced group, its servers, then N playing (M friends)', () => {
        expect(text(renderToStaticMarkup(<SyncedGroupHeader group={group(3)} />))).toBe('Synced group 3 servers 2 playing (3 friends)')
    })

    it('says 1 friend for one friend', () => {
        expect(text(renderToStaticMarkup(<SyncedGroupHeader group={group(1)} />))).toBe('Synced group 3 servers 2 playing (1 friend)')
    })

    it('says just N playing with no friends, and signed out', () => {
        expect(text(renderToStaticMarkup(<SyncedGroupHeader group={group(0)} />))).toBe('Synced group 3 servers 2 playing')
        expect(text(renderToStaticMarkup(<SyncedGroupHeader group={group(null)} />))).toBe('Synced group 3 servers 2 playing')
    })

    it('has no free count and no dots', () => {
        const markup = renderToStaticMarkup(<SyncedGroupHeader group={group(2)} />)
        expect(markup).not.toContain('free')
        expect(markup).not.toContain('·')
    })

    it('keeps each count on one line', () => {
        const markup = renderToStaticMarkup(<SyncedGroupCounts text="12 playing (10 friends)" />)
        expect(markup).toMatch(/class="[^"]*whitespace-nowrap[^"]*" data-group-counts/)
    })

    it('never shows a map, even when every member is on one', () => {
        const markup = renderToStaticMarkup(<SyncedGroupHeader group={group(0)} />)
        expect(markup).not.toContain('<img')
        expect(markup).not.toContain('Same')
    })
})
