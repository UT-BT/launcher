import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { RegionMode, RegionPickerState } from '@/app/hooks/useRegionPicker'
import { emptyChoices, freeServers, specificChoices, type EmptyChoice, type EmptyKind } from '@/app/utils/joinEmpty'
import { regionGroups, regionServers, selectedIn, selectedRegion } from '@/app/utils/regionPicker'
import type { Server } from '@/app/utils/server-utils'
import { JoinEmptyBody, JoinEmptyFooter, type JoinEmptyBodyProps } from './JoinEmptyView'

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ content, children }: { content: ReactNode; children: ReactNode }) => <span data-tooltip={String(content)}>{children}</span>,
}))

function server(n: number, region: string, overrides: Partial<Server> = {}): Server {
    return {
        id: `srv-${n}`, ip: `192.0.2.${n}`, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (${region})`, hostport: 7777,
        map_name: `CTF-BT-Map${n}`, player_count: 0, max_players: 1, spectators: 0, time_limit_minutes: 0, remaining_time_seconds: 0,
        goal_team_score: 0, red_team_score: 0, blue_team_score: 0, certified_records: true, ruleset: 'certified', region,
        tournament: false, password_protected: false, sync_ready: false, players: [], sync_group: null, ...overrides,
    }
}

const SERVERS: Server[] = [
    server(1, 'Germany', { ping: 40 }),
    server(2, 'Germany', { ping: 20 }),
    server(3, 'Poland', { ping: 30 }),
    server(4, 'Germany', { ping: 50, tournament: true, max_players: 2, hostname: '[UTBT.NET] - BunnyTrack Duel Server #4 (Germany)' }),
    server(5, 'Germany', { ping: 60, password_protected: true }),
    server(6, 'Germany', { ping: 70, ruleset: 'casual', max_players: 12, hostname: '[UTBT.NET] - BunnyTrack Casual Server #6 (Germany)' }),
    server(7, 'Poland', { ping: 10, player_count: 1 }),
]

const FREE = freeServers(SERVERS)
const CHOICES = emptyChoices(FREE)

function pickerOf(kind: EmptyKind, mode: RegionMode = 'region', regionKey: string | null = null, favorites: string[] = []): RegionPickerState<EmptyChoice> {
    const regions = regionGroups(CHOICES[kind])
    const region = selectedRegion(regions, regionKey)
    const servers = regionServers(region, specificChoices(FREE, new Set(favorites)))
    return {
        regions, region, servers, server: selectedIn(servers, null), mode, setRegion: () => {}, setServer: () => {}, setMode: () => {},
    }
}

const body = (overrides: Partial<JoinEmptyBodyProps> = {}) => renderToStaticMarkup(
    <JoinEmptyBody
        loading={false}
        picker={pickerOf('certified')}
        kind="certified"
        bothKinds={false}
        onKind={() => {}}
        showPing
        touch={false}
        error={null}
        privacy={null}
        {...overrides}
    />,
)

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const rows = (markup: string, attribute: string) => [...markup.matchAll(new RegExp(`<label[^>]*${attribute}="([^"]+)"[^>]*>(.*?)</label>`, 'g'))]
    .map(match => `${match[1]}${/checked=""/.test(match[2]) ? '*' : ''} ${text(match[2])}`)

describe('the Join empty server window, simple view', () => {
    it('counts only the free certified servers per region, without tournament or password ones, best ping preselected', () => {
        const markup = body()
        expect(rows(markup, 'data-region')).toEqual(['germany* Germany 2 free 20 ms', 'poland Poland 1 free 30 ms'])
        expect(markup).not.toContain('data-join-empty-kinds')
        expect(markup).toContain('Choose a specific server')
    })

    it('shows a Certified and Casual switch above the regions when asked, Certified first', () => {
        const markup = body({ bothKinds: true })
        expect(markup.indexOf('data-join-empty-kinds')).toBeLessThan(markup.indexOf('data-region='))
        const switches = [...markup.matchAll(/<button[^>]*role="radio" aria-checked="(true|false)"[^>]*>([^<]+)<\/button>/g)].map(m => `${m[2]}${m[1] === 'true' ? '*' : ''}`)
        expect(switches).toEqual(['Certified*', 'Casual'])
    })

    it('lists the casual regions when Casual is on', () => {
        const markup = body({ bothKinds: true, kind: 'casual', picker: pickerOf('casual') })
        expect(rows(markup, 'data-region')).toEqual(['germany* Germany 1 free 70 ms'])
        expect(markup).toMatch(/aria-checked="true"[^>]*>Casual</)
    })

    it('says so when no server is free, and shows the list error', () => {
        const none: RegionPickerState<EmptyChoice> = { ...pickerOf('certified'), regions: [], region: null, servers: [], server: null }
        expect(text(body({ picker: none }))).toContain('No server is free right now.')
        expect(body({ picker: none, loading: true })).toContain('aria-busy="true"')
        expect(body({ error: 'The game is not installed.' })).toContain('role="alert"')
    })
})

describe('the Join empty server window, specific servers', () => {
    it('lists every free server of the selected region only, tournament and password ones with their marks, favourites first with their star', () => {
        const markup = body({ picker: pickerOf('certified', 'server', 'germany', ['srv-5']) })
        expect(rows(markup, 'data-region-server')).toEqual([
            'srv-5 DE 5 Map5 60 ms',
            'srv-2* DE 2 Map2 20 ms',
            'srv-1 DE 1 Map1 40 ms',
            'srv-4 DE 4 Duel Map4 50 ms',
            'srv-6 DE 6 Casual Map6 70 ms',
        ])
        expect(markup).toContain('data-join-empty-favorite')
        expect(markup.match(/data-join-empty-favorite/g)).toHaveLength(1)
        expect(markup).toContain('aria-label="Password required"')
        expect(markup).not.toContain('srv-3')
        expect(markup).toContain('Choose a region instead')
    })

    it('spells the lock out on touch', () => {
        const markup = body({ touch: true, picker: pickerOf('certified', 'server', 'germany') })
        expect(markup).not.toContain('aria-label="Password required"')
        expect(text(markup)).toContain('DE 5 Password required')
    })
})

describe('the Sync Privacy row', () => {
    const privacy = { mode: 2 as const, saving: false, error: null, onChange: () => {} }

    it('shows nothing when signed out', () => {
        expect(body()).not.toContain('data-join-empty-privacy')
        expect(text(body())).not.toContain('Sync Privacy')
    })

    it('shows the four choices with yours checked and its one line, signed in', () => {
        const markup = body({ privacy })
        expect(markup).toContain('data-join-empty-privacy')
        const choices = [...markup.matchAll(/<button[^>]*role="radio" aria-checked="(true|false)"[^>]*>([^<]+)<\/button>/g)].map(m => `${m[2]}${m[1] === 'true' ? '*' : ''}`)
        expect(choices).toEqual(['Open', 'Ask*', 'Friends only', 'Off'])
        expect(markup).toContain('role="radiogroup" aria-label="Sync Privacy"')
        expect(text(markup)).toContain('Choose who can join you on this server.')
        expect(markup.indexOf('data-region=')).toBeLessThan(markup.indexOf('data-join-empty-privacy'))
    })

    it('locks the choices while saving and shows an error', () => {
        const markup = body({ privacy: { ...privacy, saving: true, error: 'Sync Privacy could not be saved.' } })
        expect(markup.match(/role="radio"[^>]*disabled=""/g)).toHaveLength(4)
        expect(markup).toMatch(/role="alert"[^>]*>Sync Privacy could not be saved\.</)
    })

    it('has no semicolons in its lines', () => {
        expect(text(body({ privacy, bothKinds: true }))).not.toContain(';')
    })
})

describe('the footer', () => {
    const footer = (canJoin: boolean, joining: boolean) => renderToStaticMarkup(
        <JoinEmptyFooter canJoin={canJoin} joining={joining} onCancel={() => {}} onJoin={() => {}} />,
    )

    it('offers Cancel and Join, Join off while nothing can be joined or a join is starting', () => {
        expect(text(footer(true, false))).toBe('Cancel Join')
        expect(footer(true, false)).not.toContain('disabled=""')
        expect(footer(false, false)).toContain('disabled=""')
        expect(text(footer(true, true))).toBe('Cancel Joining…')
        expect(footer(true, true)).toContain('disabled=""')
    })
})
