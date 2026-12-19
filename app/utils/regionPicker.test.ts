import { describe, expect, it } from 'vitest'
import type { Server } from '@/app/utils/server-utils'
import { OTHER_REGION, pickerMode, regionGroups, regionServers, selectedIn, selectedRegion, selectedServer } from './regionPicker'

function server(n: number, region: string | null, ping?: number): { server: Server } {
    return {
        server: {
            id: `srv-${n}`, ip: `192.0.2.${n}`, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n}`, hostport: 7777,
            map_name: 'CTF-BT-Other', player_count: 0, max_players: 1, spectators: 0, time_limit_minutes: 0, remaining_time_seconds: 0,
            goal_team_score: 0, red_team_score: 0, blue_team_score: 0, certified_records: true, ruleset: 'certified', region,
            tournament: false, password_protected: false, sync_ready: false, players: [], ping,
        },
    }
}

const summary = (items: { server: Server }[], failed?: ReadonlySet<string>) =>
    regionGroups(items, failed).map(region => `${region.name} ${region.items.length} ${region.ping ?? '-'} ${region.items.map(item => item.server.id).join(',')}`)

describe('the regions', () => {
    it('groups the free choices by region, keeping their order, with their count and best known ping', () => {
        expect(summary([
            server(1, 'Germany', 60), server(2, 'Poland', 30), server(3, 'Germany', 25), server(4, 'Poland', 999), server(5, 'Germany'),
        ])).toEqual([
            'Germany 3 25 srv-1,srv-3,srv-5',
            'Poland 2 30 srv-2,srv-4',
        ])
    })

    it('lists a server with no region under Other', () => {
        expect(OTHER_REGION).toBe('Other')
        expect(summary([server(1, null, 40), server(2, '  ', 50), server(3, 'Germany', 90)])).toEqual([
            'Other 2 40 srv-1,srv-2',
            'Germany 1 90 srv-3',
        ])
    })

    it('treats the same region in another case or spacing as one', () => {
        expect(summary([server(1, 'United Kingdom', 40), server(2, ' united kingdom ', 30)])).toEqual(['United Kingdom 2 30 srv-1,srv-2'])
    })

    it('sorts by best ping, regions without a ping last, then by name', () => {
        expect(regionGroups([
            server(1, 'Spain'), server(2, 'France', 80), server(3, 'Austria'), server(4, 'Poland', 20), server(5, 'Belgium', 80), server(6, null),
        ]).map(region => region.name)).toEqual(['Poland', 'Belgium', 'France', 'Austria', 'Other', 'Spain'])
    })

    it('carries the region flag, and none for Other or an unknown region', () => {
        expect(regionGroups([server(1, 'Germany', 10), server(2, null, 20), server(3, 'Atlantis', 30)]).map(region => region.flag)).toEqual([
            'https://flagcdn.com/w40/de.png', null, null,
        ])
    })

    it('leaves out servers that failed, and a region whose servers all failed', () => {
        expect(summary([server(1, 'Germany', 10), server(2, 'Poland', 30), server(3, 'Germany', 20)], new Set(['srv-1', 'srv-3']))).toEqual([
            'Poland 1 30 srv-2',
        ])
    })
})

describe('the selection', () => {
    const regions = regionGroups([server(1, 'Germany', 60), server(2, 'Poland', 30), server(3, 'Poland', 20), server(4, 'Germany', 50)])

    it('preselects the best-ping region, and keeps a region you picked while it is listed', () => {
        expect(selectedRegion(regions, null)?.name).toBe('Poland')
        expect(selectedRegion(regions, 'germany')?.name).toBe('Germany')
        expect(selectedRegion(regions, 'spain')?.name).toBe('Poland')
        expect(selectedRegion([], null)).toBeNull()
    })

    it('preselects the lowest-ping server of the region, and keeps one you picked while it is listed', () => {
        const germany = selectedRegion(regions, 'germany')
        expect(selectedServer(germany, null)?.server.id).toBe('srv-4')
        expect(selectedServer(germany, 'srv-1')?.server.id).toBe('srv-1')
        expect(selectedServer(germany, 'srv-2')?.server.id).toBe('srv-4')
        expect(selectedServer(null, null)).toBeNull()
    })

    it('preselects the first server when no ping is known', () => {
        const unknown = regionGroups([server(1, 'Germany'), server(2, 'Germany')])
        expect(selectedServer(unknown[0], null)?.server.id).toBe('srv-1')
    })

    it('stays on the specific servers of the region they were opened for, and goes back to the regions when it drops out', () => {
        expect(pickerMode(selectedRegion(regions, 'germany'), 'germany')).toBe('server')
        expect(pickerMode(selectedRegion(regions, 'poland'), 'germany')).toBe('region')
        expect(pickerMode(selectedRegion(regions, 'germany'), null)).toBe('region')
        const withoutGermany = regionGroups([server(1, 'Germany', 60), server(2, 'Poland', 30), server(4, 'Germany', 50)], new Set(['srv-1', 'srv-4']))
        expect(pickerMode(selectedRegion(withoutGermany, 'germany'), 'germany')).toBe('region')
        expect(pickerMode(null, 'germany')).toBe('region')
    })
})

describe('a wider list for the specific servers', () => {
    const counted = [server(1, 'Germany', 60), server(2, 'Poland', 30)]
    const listed = [server(3, ' germany ', 90), server(1, 'Germany', 60), server(2, 'Poland', 30), server(4, null, 10)]
    const regions = regionGroups(counted)

    it('lists every server of the selected region from the wider list, in its order, and only the region when none is given', () => {
        const germany = selectedRegion(regions, 'germany')
        expect(regionServers(germany, listed).map(item => item.server.id)).toEqual(['srv-3', 'srv-1'])
        expect(regionServers(germany).map(item => item.server.id)).toEqual(['srv-1'])
        expect(regionServers(null, listed)).toEqual([])
    })

    it('preselects the lowest ping in the list, and keeps a server you picked while it is listed', () => {
        const germany = regionServers(selectedRegion(regions, 'germany'), listed)
        expect(selectedIn(germany, null)?.server.id).toBe('srv-1')
        expect(selectedIn(germany, 'srv-3')?.server.id).toBe('srv-3')
        expect(selectedIn(germany, 'srv-2')?.server.id).toBe('srv-1')
        expect(selectedIn([], null)).toBeNull()
    })
})
