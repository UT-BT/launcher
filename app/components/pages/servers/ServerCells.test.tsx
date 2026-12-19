import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import type { Server, ServerPlayer } from '@/app/utils/server-utils'
import { PlayerCell, ServerName, ServerRowActions, WatchingCell, serverRowActions, togetherAction, type RowJoin, type RowTogether } from './ServerCells'

function person(id: string, name: string, spectator = false): ServerPlayer {
    return { id, name, alias: name, ping: 50, time: 0, team: 0, deaths: 0, is_spectator: spectator, active_title: null }
}

function server(overrides: Partial<Server> = {}): Server {
    return {
        id: 'srv',
        ip: '192.0.2.1',
        hostname: '[UTBT.NET] - BunnyTrack Certified Server #7 (Germany)',
        hostport: 7777,
        map_name: 'CTF-BT-Test',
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
        sync_ready: false,
        players: [],
        ...overrides,
    }
}

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ content, children }: { content: ReactNode; children: ReactNode }) => <span data-tooltip={String(content)}>{children}</span>,
}))

const render = (element: ReactElement) => renderToStaticMarkup(<ThemeProvider>{element}</ThemeProvider>)

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const JOIN: RowJoin = { disabledReason: null, onPlay: () => {}, onWatch: () => {} }
const FAVORITE = { isFavorited: false, onToggle: () => {} }

const TOGETHER: RowTogether = { disabledReason: null, onOpen: () => {} }

const buttons = (s: Server, join: RowJoin | null = JOIN, together: RowTogether | null = null) =>
    [...render(<ServerRowActions server={s} join={join} together={together} favorite={FAVORITE} />).matchAll(/<button[^>]*>(.*?)<\/button>/g)]
        .map(match => text(match[1]) || (match[0].match(/aria-label="([^"]+)"/)?.[1] ?? ''))

const labels = (s: Server, join: RowJoin = JOIN, together: RowTogether | null = null) =>
    serverRowActions(s, join, together).map(action => `${action.label}${action.disabledReason === null ? '' : ' (disabled)'}`)

describe('the row actions', () => {
    it('offer Play on a free server and Watch on an occupied one, each as a single button with the favorite star', () => {
        expect(buttons(server())).toEqual(['Play', 'Favorite DE 7'])
        expect(buttons(server({ player_count: 1, players: [person('1', 'Ann')] }))).toEqual(['Watch', 'Favorite DE 7'])
    })

    it('fold Play and Watch into one Play button with a menu on a multi-slot server while a slot is free, and only Watch once it is full', () => {
        const casual = { ruleset: 'casual' as const, max_players: 12 }
        expect(buttons(server({ ...casual, player_count: 3 }))).toEqual(['Play', 'Join options for DE 7', 'Favorite DE 7'])
        expect(labels(server({ ...casual, player_count: 3 }))).toEqual(['Play', 'Watch'])
        expect(buttons(server({ ...casual, player_count: 12 }))).toEqual(['Watch', 'Favorite DE 7'])
    })

    it('keep only the star without the game, on the web and on phones', () => {
        expect(buttons(server(), null)).toEqual(['Favorite DE 7'])
        expect(buttons(server({ player_count: 1 }), null)).toEqual(['Favorite DE 7'])
    })

    it('keep only the star on a member of a synced group, whose header carries Play and Watch', () => {
        const sync_group = { id: 7, map_name: 'CTF-BT-Test', member_count: 2 }
        expect(buttons(server({ sync_group }))).toEqual(['Favorite DE 7'])
        expect(buttons(server({ sync_group, player_count: 1, players: [person('1', 'Ann')] }), JOIN, TOGETHER)).toEqual(['Favorite DE 7'])
    })

    it('are disabled with the reason when the game cannot start, menu included', () => {
        const reason = 'No valid UT99 installation found'
        const single = render(<ServerRowActions server={server()} join={{ ...JOIN, disabledReason: reason }} favorite={FAVORITE} />)
        expect(single).toMatch(/<button[^>]*disabled=""[^>]*>.*Play/)
        const casual = server({ ruleset: 'casual', max_players: 12, player_count: 3 })
        const split = render(<ServerRowActions server={casual} join={{ ...JOIN, disabledReason: reason }} favorite={FAVORITE} />)
        expect(split).toContain(`data-tooltip="${reason}"`)
        expect(split).toMatch(/<button[^>]*aria-label="Join options for DE 7"[^>]*disabled=""/)
    })

    it('stay on one line, never wrapping into a second row of buttons', () => {
        const duel = server({ max_players: 2, player_count: 1, players: [person('1', 'Ann')] })
        const markup = render(<ServerRowActions server={duel} join={JOIN} together={TOGETHER} favorite={FAVORITE} />)
        expect(markup).not.toMatch(/class="[^"]*flex-wrap[^"]*" data-server-actions/)
        expect(buttons(duel, JOIN, TOGETHER)).toEqual(['Play', 'Join options for DE 7', 'Favorite DE 7'])
        expect(markup).toMatch(/<button[^>]*class="[^"]*whitespace-nowrap/)
    })
})

describe('Play together on a row', () => {
    const occupied = server({ player_count: 1, players: [person('1', 'Ann')] })
    const duel = server({ max_players: 2, player_count: 1, players: [person('1', 'Ann')] })

    it('leads on an occupied row, with Watch in its menu', () => {
        expect(buttons(occupied, JOIN, TOGETHER)).toEqual(['Play together', 'Join options for DE 7', 'Favorite DE 7'])
        expect(labels(occupied, JOIN, TOGETHER)).toEqual(['Play together', 'Watch'])
    })

    it('sits between Play and Watch in the menu of a duel server with a free slot, behind Play', () => {
        expect(labels(duel, JOIN, TOGETHER)).toEqual(['Play', 'Play together', 'Watch'])
        expect(render(<ServerRowActions server={duel} join={JOIN} together={TOGETHER} favorite={FAVORITE} />)).toContain('data-split-action="play"')
    })

    it('never shows on a free row, without someone to aim at, or without the game', () => {
        expect(labels(server(), JOIN, TOGETHER)).toEqual(['Play'])
        expect(labels(occupied, JOIN, null)).toEqual(['Watch'])
        expect(buttons(occupied, null, TOGETHER)).toEqual(['Favorite DE 7'])
    })

    it('reads the label it is given', () => {
        expect(labels(occupied, JOIN, { ...TOGETHER, label: 'Ask to play' })).toEqual(['Ask to play', 'Watch'])
        expect(labels(occupied, JOIN, { ...TOGETHER, label: 'Not joinable' })).toEqual(['Not joinable', 'Watch'])
    })

    it('hands the lead to Watch when nobody is joinable, keeping Not joinable and its reason in the menu', () => {
        const none: RowTogether = { ...TOGETHER, label: 'Not joinable', disabledReason: 'Nobody here can be joined right now.' }
        const markup = render(<ServerRowActions server={occupied} join={JOIN} together={none} favorite={FAVORITE} />)
        expect(markup).toContain('data-split-action="watch"')
        expect(markup).toMatch(/<button(?![^>]*disabled="")[^>]*>.*?Watch<\/button>/)
        expect(labels(occupied, JOIN, none)).toEqual(['Not joinable (disabled)', 'Watch'])
        expect(togetherAction(none).disabledReason).toBe('Nobody here can be joined right now.')
    })

    it('takes its own tooltip, and the default one without', () => {
        expect(togetherAction({ ...TOGETHER, label: 'Ask to play', tooltip: 'Ask first. They see it between runs.' }).hint).toBe('Ask first. They see it between runs.')
        expect(togetherAction(TOGETHER).hint).toBe('Get your own server on their map, linked with theirs')
        expect(render(<ServerRowActions server={occupied} join={JOIN} together={TOGETHER} favorite={FAVORITE} />))
            .toContain('data-tooltip="Get your own server on their map, linked with theirs"')
    })
})

describe('the player cell', () => {
    const ann = server({ player_count: 1, players: [person('1', 'AnnFox'), person('9', 'Sid', true)] })

    it('shows the player, and Free on an empty server', () => {
        expect(text(render(<PlayerCell server={ann} friendIds={null} />))).toBe('AnnFox')
        expect(text(render(<PlayerCell server={server()} friendIds={null} />))).toBe('Free')
    })

    it('marks a friend with the Friend icon after their name when signed in, never in front of them', () => {
        const markup = render(<PlayerCell server={ann} friendIds={new Set(['1'])} />)
        expect(text(markup)).toBe('AnnFox')
        expect(markup).toMatch(/>AnnFox<\/span><span data-tooltip="Friend"><span role="img" aria-label="Friend"[^>]*data-friend-icon/)
        expect(markup.match(/data-friend-icon/g)).toHaveLength(1)
    })

    it('has no Friend icon signed out or for someone who is not a friend', () => {
        expect(render(<PlayerCell server={ann} friendIds={null} />)).not.toContain('data-friend-icon')
        expect(render(<PlayerCell server={ann} friendIds={new Set(['2'])} />)).not.toContain('aria-label="Friend"')
        expect(text(render(<PlayerCell server={ann} friendIds={new Set(['2'])} />))).toBe('AnnFox')
    })

    it('lists the first name then +N on a multi-slot server, a friend first, with its slots', () => {
        const busy = server({
            ruleset: 'casual', max_players: 12, player_count: 3,
            players: [person('1', 'Amy'), person('2', 'Bo'), person('3', 'Zed')],
        })
        expect(text(render(<PlayerCell server={busy} friendIds={null} />))).toBe('Amy +2 3/12')
        const withFriend = render(<PlayerCell server={busy} friendIds={new Set(['3'])} />)
        expect(text(withFriend)).toBe('Zed +2 3/12')
        expect(withFriend).toMatch(/>Zed<\/span><span data-tooltip="Friend"><span role="img" aria-label="Friend"/)
        expect(text(render(<PlayerCell server={server({ ruleset: 'casual', max_players: 12 })} friendIds={null} />))).toBe('Free 0/12')
    })
})

describe('the server and watching cells', () => {
    it('show a known region\'s flag image, with the full name as its tooltip and accessible name', () => {
        const markup = render(<ServerName server={server()} touch={false} />)
        expect(markup).toContain('data-tooltip="Germany · Certified Server #7"')
        expect(markup).toMatch(/role="img" aria-label="Germany · Certified Server #7"[^>]*data-server-flag/)
        expect(markup).toMatch(/<img src="https:\/\/flagcdn\.com\/w40\/de\.png" alt=""/)
        expect(text(markup)).toBe('')
        expect(markup).not.toContain('data-server-type')
    })

    it('read a city after the country as the country\'s flag', () => {
        const miami = server({ region: 'US Miami', hostname: '[UTBT.NET] - BunnyTrack Certified Server #2 (US Miami)' })
        const markup = render(<ServerName server={miami} touch={false} />)
        expect(markup).toContain('flagcdn.com/w40/us.png')
        expect(markup).toContain('aria-label="US Miami · Certified Server #2"')
    })

    it('fall back to the short name for an unknown region, or none, with no flag', () => {
        const unknown = render(<ServerName server={server({ region: 'Atlantis', hostname: '[UTBT.NET] - BunnyTrack Certified Server #4 (Atlantis)' })} touch={false} />)
        expect(text(unknown)).toBe('ATL 4')
        expect(unknown).not.toContain('<img')
        expect(unknown).not.toContain('data-server-flag')
        expect(text(render(<ServerName server={server({ region: null })} touch={false} />))).toBe('Certified #7')
    })

    it('label the type of a server that is not one-slot certified, after the flag', () => {
        const casual = render(<ServerName server={server({ ruleset: 'casual', max_players: 12 })} touch={false} />)
        expect(casual).toMatch(/data-server-flag[^]*data-server-type[^>]*>Casual/)
        expect(text(render(<ServerName server={server({ tournament: true, max_players: 2 })} touch={false} />))).toBe('Duel')
    })

    it('count the watchers with the eye, and show nothing without any', () => {
        const markup = render(<WatchingCell server={server({ spectators: 2 })} friendIds={null} />)
        expect(markup).toContain('aria-label="2 watching"')
        expect(markup).toMatch(/role="img"/)
        expect(text(markup)).toBe('2')
        expect(render(<WatchingCell server={server()} friendIds={null} />)).toBe('')
    })

    it('make the count a button that opens the spectator list when there are names', () => {
        const watched = server({ player_count: 1, spectators: 2, players: [person('1', 'Ann'), person('8', 'Sid', true), person('9', 'Tia', true)] })
        const markup = render(<WatchingCell server={watched} friendIds={new Set(['8'])} />)
        expect(markup).toMatch(/<button[^>]*aria-label="2 watching"[^>]*data-watching/)
        expect(markup).toContain('aria-haspopup="menu"')
        expect(markup).toContain('aria-expanded="false"')
        expect(text(markup)).toBe('2')
        expect(markup).not.toContain('Sid')
    })
})
