import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import { playChoices, playSteps } from '@/app/utils/playTogether'
import type { Server } from '@/app/utils/server-utils'
import { PlayWithBody, PlayWithFooter, type PlayWithBodyProps, type PlayWithFooterProps } from './PlayWithView'

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

function server(n: number, overrides: Partial<Server> = {}): Server {
    return {
        id: `srv-${n}`, ip: `192.0.2.${n}`, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (Germany)`, hostport: 7777,
        map_name: 'CTF-BT-Other', player_count: 0, max_players: 1, spectators: 0, time_limit_minutes: 0, remaining_time_seconds: 0,
        goal_team_score: 0, red_team_score: 0, blue_team_score: 0, certified_records: true, ruleset: 'certified', region: 'Germany',
        tournament: false, password_protected: false, players: [], ...overrides,
    }
}

const GROUP = { id: 9, map_name: 'CTF-BT-Their', member_count: 3 }
const THEIRS = server(1, { map_name: 'CTF-BT-Their', player_count: 1, sync_group: GROUP })
const SERVERS = [
    THEIRS,
    server(2, { sync_group: GROUP, map_name: 'CTF-BT-Their', ping: 70 }),
    server(3, { map_name: 'CTF-BT-Their', ping: 20 }),
    ...Array.from({ length: 6 }, (_, i) => server(i + 4, { ping: 40 + i })),
]
const CHOICES = playChoices(SERVERS, THEIRS, 'CTF-BT-Their')
const TARGET = { id: '42', name: 'Ann', serverId: 'srv-1', mapName: 'CTF-BT-Their' }

const BODY: PlayWithBodyProps = {
    target: TARGET, mapName: 'CTF-BT-Their', friend: true, loading: false, choices: CHOICES, showAll: false, selectedId: 'srv-3',
    phase: 'pick', steps: [], done: 0, error: null, showPing: false, onSelect: () => {}, onShowAll: () => {},
}

const body = (overrides: Partial<PlayWithBodyProps> = {}) =>
    renderToStaticMarkup(<ThemeProvider><PlayWithBody {...BODY} {...overrides} /></ThemeProvider>)

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const radios = (markup: string) => [...markup.matchAll(/<label[^>]*data-play-choice="([^"]+)"[^>]*>(.*?)<\/label>/g)]
    .map(match => `${match[1]}${/checked=""/.test(match[2]) ? '*' : ''} ${text(match[2])}`)

describe('the Play with dialog', () => {
    it('heads with their map and the friend line, then says what you get', () => {
        const markup = body()
        expect(markup).toContain('data-play-with-map')
        expect(text(markup)).toContain('Their Friends link up without asking. You get your own server on their map, linked with theirs.')
    })

    it('tells you a player who is not a friend is asked first', () => {
        expect(text(body({ friend: false }))).toContain('Ann is asked first and sees it between runs.')
    })

    it('lists five choices in pick order with their marks, the preselected one checked, then Show all', () => {
        const markup = body()
        expect(radios(markup)).toEqual([
            'srv-2 DE 2 Ready: already linked with their group',
            'srv-3* DE 3 Already on Their',
            'srv-4 DE 4 Switches to Their',
            'srv-5 DE 5 Switches to Their',
            'srv-6 DE 6 Switches to Their',
        ])
        expect(text(markup)).toContain('Show all 8 free servers')
    })

    it('lists every choice after Show all', () => {
        const markup = body({ showAll: true })
        expect(radios(markup)).toHaveLength(8)
        expect(markup).not.toContain('Show all')
    })

    it('says so when no server is free', () => {
        const markup = body({ choices: [] })
        expect(markup).toContain('data-play-with-none')
        expect(radios(markup)).toEqual([])
    })

    it('shows an error in the dialog, above the pick', () => {
        const markup = body({ error: 'That server was just taken. Pick another one.' })
        expect(markup).toMatch(/role="alert"[^>]*>That server was just taken\. Pick another one\.</)
        expect(radios(markup)).toHaveLength(5)
    })

    it('ticks each step as it is done', () => {
        const steps = playSteps({ server: server(4), mapName: 'CTF-BT-Their', name: 'Ann', friend: true, gameOpen: false })
        const states = (done: number, phase: PlayWithBodyProps['phase'] = 'running') =>
            [...body({ phase, steps, done }).matchAll(/data-step-state="(\w+)"/g)].map(match => match[1])
        expect(states(0)).toEqual(['current', 'waiting', 'waiting', 'waiting'])
        expect(states(1)).toEqual(['done', 'current', 'waiting', 'waiting'])
        expect(states(2)).toEqual(['done', 'done', 'current', 'waiting'])
        expect(states(3, 'started')).toEqual(['done', 'done', 'done', 'current'])
        const markup = body({ phase: 'running', steps, done: 1 })
        expect(text(markup)).toContain('Holding DE 4 for you , done Switching DE 4 to Their Starting Unreal Tournament Linking up with Ann')
        expect(radios(markup)).toEqual([])
        expect(body({ phase: 'started', steps, done: 3 })).toContain('data-play-with-in-game')
    })
})

const FOOTER: PlayWithFooterProps = {
    name: 'Ann', phase: 'pick', canPlay: true, canWatch: true, onWatch: () => {}, onCancel: () => {}, onPlay: () => {},
}

const footerButtons = (overrides: Partial<PlayWithFooterProps> = {}) =>
    [...renderToStaticMarkup(<PlayWithFooter {...FOOTER} {...overrides} />).matchAll(/<button([^>]*)>(.*?)<\/button>/g)]
        .map(match => `${text(match[2])}${/disabled=""/.test(match[1]) ? ' (disabled)' : ''}`)

describe('the dialog footer', () => {
    it('offers Watch instead, Cancel and Play together while you pick', () => {
        expect(footerButtons()).toEqual(['Watch Ann instead', 'Cancel', 'Play together'])
        expect(footerButtons({ canPlay: false })).toEqual(['Watch Ann instead', 'Cancel', 'Play together (disabled)'])
    })

    it('offers only Cancel while the steps run, and Close once the game has the link', () => {
        expect(footerButtons({ phase: 'running' })).toEqual(['Cancel'])
        expect(footerButtons({ phase: 'started' })).toEqual(['Close'])
    })
})
