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
    target: TARGET, mapName: 'CTF-BT-Their', link: 'friend', loading: false, choices: CHOICES, showAll: false, selectedId: 'srv-3',
    phase: 'pick', steps: [], done: 0, error: null, showPing: false, onSelect: () => {}, onShowAll: () => {},
}

const body = (overrides: Partial<PlayWithBodyProps> = {}) =>
    renderToStaticMarkup(<ThemeProvider><PlayWithBody {...BODY} {...overrides} /></ThemeProvider>)

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

const radios = (markup: string) => [...markup.matchAll(/<label[^>]*data-play-choice="([^"]+)"[^>]*>(.*?)<\/label>/g)]
    .map(match => `${match[1]}${/checked=""/.test(match[2]) ? '*' : ''} ${text(match[2])}`)

describe('the Play with dialog', () => {
    const relation = (markup: string) => markup.match(/data-play-with-relation[^>]*>([^<]*)</)?.[1]

    it('heads with their map and what you get, for a friend and for an Open player', () => {
        for (const link of ['friend', 'open'] as const) {
            const markup = body({ link })
            expect(markup).toContain('data-play-with-map')
            expect(relation(markup)).toBe('You will get your own server to play this map together with them.')
        }
    })

    it('says who accepted and asks you to pick a server after a yes', () => {
        const markup = body({ link: 'accepted' })
        expect(relation(markup)).toBe('Ann accepted your request! Select a server below to link up.')
        expect(radios(markup)).toHaveLength(5)
    })

    it('has no separate explanation paragraph', () => {
        for (const link of ['friend', 'open', 'accepted', 'ask'] as const) {
            expect(text(body({ link }))).not.toContain('linked with theirs')
        }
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

    const closedSteps = playSteps({ server: server(4), mapName: 'CTF-BT-Their', gameOpen: false })
    const stepsOf = (overrides: Partial<PlayWithBodyProps>) =>
        [...body({ steps: closedSteps, ...overrides }).matchAll(/<li[^>]*data-step-state="(\w+)"[^>]*>(.*?)<\/li>/g)]
            .map(match => `${match[1]} ${text(match[2])}`)

    it('ticks each step as it is done, with the dots on the current step only', () => {
        expect(stepsOf({ phase: 'running', done: 0 })).toEqual([
            'current Putting a hold on the server for you…',
            'waiting Switching the server to Their',
            'waiting Starting Unreal Tournament',
            'waiting Linking together with the group',
        ])
        expect(stepsOf({ phase: 'running', done: 1 })).toEqual([
            'done Putting a hold on the server for you , done',
            'current Switching the server to Their…',
            'waiting Starting Unreal Tournament',
            'waiting Linking together with the group',
        ])
        expect(stepsOf({ phase: 'running', done: 2 })[2]).toBe('current Starting Unreal Tournament…')
        expect(radios(body({ phase: 'running', steps: closedSteps, done: 1 }))).toEqual([])
    })

    it('says the server is already on the map without dots when it is', () => {
        const steps = playSteps({ server: server(4, { map_name: 'CTF-BT-Their' }), mapName: 'CTF-BT-Their', gameOpen: false })
        expect(stepsOf({ phase: 'running', done: 1, steps })[1]).toBe('current The server is already on Their')
        expect(stepsOf({ phase: 'running', done: 2, steps })[1]).toBe('done The server is already on Their , done')
    })

    it('switches the running game to the server when the game is open', () => {
        const steps = playSteps({ server: server(4), mapName: 'CTF-BT-Their', gameOpen: true })
        expect(stepsOf({ phase: 'running', done: 2, steps })[2]).toBe('current Switching your game to the server…')
    })

    it('keeps linking current while it waits for the link, with Close and no closing line yet', () => {
        const markup = body({ phase: 'linking', steps: closedSteps, done: 3 })
        expect(stepsOf({ phase: 'linking', done: 3 })[3]).toBe('current Linking together with the group…')
        expect(markup).not.toContain('data-play-with-linked')
        expect(markup).not.toContain('data-play-with-in-game')
    })

    it('ticks every step and says you are linked once the list shows it', () => {
        const markup = body({ phase: 'linked', steps: closedSteps, done: 4 })
        expect(stepsOf({ phase: 'linked', done: 4 }).map(step => step.split(' ')[0])).toEqual(['done', 'done', 'done', 'done'])
        expect(markup).toMatch(/data-play-with-linked[^>]*>You(&#x27;|')re linked with the group\. Have fun!</)
        expect(markup).not.toContain('data-play-with-in-game')
    })

    it('says the game has the link when time runs out, with no step still running', () => {
        const markup = body({ phase: 'started', steps: closedSteps, done: 3 })
        expect(stepsOf({ phase: 'started', done: 3 })[3]).toBe('waiting Linking together with the group')
        expect(markup).toMatch(/data-play-with-in-game[^>]*>Unreal Tournament has the link\. You link up once you spawn\.</)
        expect(markup).not.toContain('data-play-with-linked')
    })

    it('has no semicolons anywhere in the window', () => {
        const views = [
            body(), body({ link: 'accepted' }), body({ choices: [] }),
            body({ phase: 'running', steps: closedSteps, done: 1 }), body({ phase: 'linked', steps: closedSteps, done: 4 }),
            body({ phase: 'started', steps: closedSteps, done: 3 }),
            ...(['sending', 'asking', 'cannot'] as const).map(phase => body({ phase, link: 'ask' })),
        ]
        for (const markup of views) expect(text(markup)).not.toContain(';')
    })
})

describe('asking to play', () => {
    const asking = (phase: PlayWithBodyProps['phase'], overrides: Partial<PlayWithBodyProps> = {}) => body({ phase, link: 'ask', ...overrides })

    const status = (markup: string) => markup.match(/<p role="status"[^>]*>(.*?)<\/p>/)?.[1] ?? null

    it('says it is asking while the ask is sent, with a spinner and no pick', () => {
        const markup = asking('sending')
        expect(text(status(markup) ?? '')).toBe('Asking Ann…')
        expect(status(markup)).toContain('data-play-with-spinner')
        expect(radios(markup)).toEqual([])
        expect(markup).not.toContain('Pick a free server')
    })

    it('says the request was sent and when they see it while it waits, with a spinner', () => {
        const markup = asking('asking')
        expect(text(status(markup) ?? '')).toBe('The player has been sent your join request. They will be given the message at their next death. Please wait…')
        expect(status(markup)).toContain('data-play-with-spinner')
        expect(markup).toContain('data-play-with-ask="asking"')
        expect(markup).toMatch(/data-play-with-relation[^>]*>You will get your own server to play this map together with them\.</)
        expect(radios(markup)).toEqual([])
    })

    it('says the same line for a decline and an expiry', () => {
        const markup = asking('cannot')
        expect(text(status(markup) ?? '')).toBe("Ann can't play right now.")
        expect(markup).not.toContain('data-play-with-spinner')
        expect(markup).not.toContain('Asked Ann')
        expect(radios(markup)).toEqual([])
    })

    it('shows an error in place, without a pick', () => {
        const markup = asking('askFailed', { error: "That player isn't on a server right now." })
        expect(markup).toMatch(/role="alert"[^>]*>That player isn(&#x27;|')t on a server right now\.</)
        expect(markup).not.toContain('role="status"')
        expect(radios(markup)).toEqual([])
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
        expect(footerButtons({ phase: 'linking' })).toEqual(['Close'])
        expect(footerButtons({ phase: 'linked' })).toEqual(['Close'])
        expect(footerButtons({ phase: 'started' })).toEqual(['Close'])
    })

    it('offers only Cancel while asking, and Close once they cannot play or the ask failed', () => {
        expect(footerButtons({ phase: 'sending' })).toEqual(['Cancel'])
        expect(footerButtons({ phase: 'asking' })).toEqual(['Cancel'])
        expect(footerButtons({ phase: 'cannot' })).toEqual(['Close'])
        expect(footerButtons({ phase: 'askFailed' })).toEqual(['Close'])
    })
})
