import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { RegionMode, RegionPickerState } from '@/app/hooks/useRegionPicker'
import { regionGroups, selectedRegion, selectedServer } from '@/app/utils/regionPicker'
import type { Server } from '@/app/utils/server-utils'
import { RegionPicker } from './RegionPicker'

function server(n: number, region: string | null, ping?: number): Server {
    return {
        id: `srv-${n}`, ip: `192.0.2.${n}`, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n}`, hostport: 7777,
        map_name: 'CTF-BT-Other', player_count: 0, max_players: 1, spectators: 0, time_limit_minutes: 0, remaining_time_seconds: 0,
        goal_team_score: 0, red_team_score: 0, blue_team_score: 0, certified_records: true, ruleset: 'certified', region,
        tournament: false, password_protected: false, sync_ready: false, players: [], ping,
    }
}

interface Choice {
    server: Server
    line: string
}

const CHOICES: Choice[] = [
    { server: server(1, 'Germany', 60), line: 'Switches to Their' },
    { server: server(2, 'Poland', 30), line: 'Already on Their' },
    { server: server(3, 'Germany', 25), line: 'Switches to Their' },
    { server: server(4, null), line: 'Switches to Their' },
    { server: server(5, 'Germany', 40), line: 'Already on Their' },
]

function state(mode: RegionMode, regionKey: string | null = null, serverId: string | null = null): RegionPickerState<Choice> {
    const regions = regionGroups(CHOICES)
    const region = selectedRegion(regions, regionKey)
    return {
        regions, region, servers: region?.items ?? [], server: selectedServer(region, serverId), mode, setRegion: () => {}, setServer: () => {}, setMode: () => {},
    }
}

const render = (picker: RegionPickerState<Choice>, extra: { above?: ReactNode; marks?: boolean } = {}) => renderToStaticMarkup(
    <RegionPicker
        picker={picker}
        name="test"
        showPing
        above={extra.above}
        renderLine={choice => choice.line}
        renderMarks={extra.marks ? choice => <span data-mark>{choice.server.id === 'srv-5' ? '★' : ''}</span> : undefined}
    />,
)

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const rows = (markup: string, attribute: string) => [...markup.matchAll(new RegExp(`<label[^>]*${attribute}="([^"]+)"[^>]*>(.*?)</label>`, 'g'))]
    .map(match => `${match[1]}${/checked=""/.test(match[2]) ? '*' : ''} ${text(match[2])}`)

describe('the region picker', () => {
    it('lists the regions with their count and best ping, sorted by ping, Other last, the best preselected', () => {
        const markup = render(state('region'))
        expect(markup).toMatch(/<legend[^>]*>Pick a region<\/legend>/)
        expect(markup).toContain('role="radiogroup" aria-label="Regions"')
        expect(rows(markup, 'data-region')).toEqual([
            'germany* Germany 3 free 25 ms',
            'poland Poland 1 free 30 ms',
            'other Other 1 free …',
        ])
    })

    it('shows the same flag image as the Servers page, and a plain mark for Other', () => {
        const markup = render(state('region'))
        expect(markup).toMatch(/data-region="germany".*?<img[^>]*src="https:\/\/flagcdn\.com\/w40\/de\.png"/)
        expect(markup).toMatch(/data-region="poland".*?<img[^>]*src="https:\/\/flagcdn\.com\/w40\/pl\.png"/)
        expect(markup).not.toMatch(/data-region="other"[^>]*>(?:(?!<\/label>).)*<img/)
    })

    it('keeps a region you picked', () => {
        expect(rows(render(state('region', 'poland')), 'data-region')[1]).toBe('poland* Poland 1 free 30 ms')
    })

    it('offers to choose a specific server under the regions', () => {
        const markup = render(state('region'))
        expect(markup).toMatch(/<button[^>]*data-region-mode="server"[^>]*>Choose a specific server<\/button>/)
        expect(rows(markup, 'data-region-server')).toEqual([])
    })

    it('lists every free server of the selected region only, with its line and ping, and goes back to the regions', () => {
        const markup = render(state('server', 'germany'))
        expect(rows(markup, 'data-region')).toEqual([])
        expect(markup).toMatch(/<legend[^>]*>Pick a server in Germany<\/legend>/)
        expect(rows(markup, 'data-region-server')).toEqual([
            'srv-1 DE 1 Switches to Their 60 ms',
            'srv-3* DE 3 Switches to Their 25 ms',
            'srv-5 DE 5 Already on Their 40 ms',
        ])
        expect(markup).toMatch(/<button[^>]*data-region-mode="region"[^>]*>Choose a region instead<\/button>/)
    })

    it('lists the servers of another selected region, keeping a server you picked', () => {
        expect(rows(render(state('server', 'poland')), 'data-region-server')).toEqual(['srv-2* PL 2 Already on Their 30 ms'])
        expect(rows(render(state('server', 'germany', 'srv-5')), 'data-region-server')[2]).toBe('srv-5* DE 5 Already on Their 40 ms')
    })

    it('takes a switch above the regions and extra marks per server', () => {
        const markup = render(state('server', 'germany'), { above: <div data-above>Certified</div>, marks: true })
        expect(markup.indexOf('data-above')).toBeLessThan(markup.indexOf('<fieldset'))
        expect(rows(markup, 'data-region-server')[2]).toBe('srv-5 DE 5 ★ Already on Their 40 ms')
    })

    it('hides the ping when the platform cannot ping', () => {
        const markup = renderToStaticMarkup(<RegionPicker picker={state('region')} name="test" showPing={false} renderLine={choice => choice.line} />)
        expect(rows(markup, 'data-region')[0]).toBe('germany* Germany 3 free')
    })
})
