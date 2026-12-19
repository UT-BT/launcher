import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '@/app/theme/ThemeProvider'
import { GROUP_LINES, PLAY_LINES, groupButton, groupPlayers, type PlayAnswers, type TogetherButton } from '@/app/utils/playTogether'
import type { Server, ServerPlayer, SyncedGroup } from '@/app/utils/server-utils'
import { GROUP_MENU, GroupActions, groupActions, type GroupWatch } from './GroupActions'
import { GROUP_PICKER_EMPTY, GroupAskList, GroupPickerLine, GroupWatchList, personToWatch } from './GroupPickers'

vi.mock('@/app/components/ui/tooltip', () => ({
    Tooltip: ({ content, children }: { content: ReactNode; children: ReactNode }) => <span data-tooltip={String(content)}>{children}</span>,
}))

function person(id: string, name: string, spectator = false): ServerPlayer {
    return { id, name, alias: name, ping: 50, time: 0, team: 0, deaths: 0, is_spectator: spectator, active_title: null }
}

const SYNC = { id: 9, map_name: 'CTF-BT-Alpha', member_count: 3 }

function server(n: number, overrides: Partial<Server> = {}): Server {
    return {
        id: `srv-${n}`, ip: `192.0.2.${n}`, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (Germany)`, hostport: 7777,
        map_name: 'CTF-BT-Alpha', player_count: 0, max_players: 1, spectators: 0, time_limit_minutes: 0, remaining_time_seconds: 0,
        goal_team_score: 0, red_team_score: 0, blue_team_score: 0, certified_records: true, ruleset: 'certified', region: 'Germany',
        tournament: false, password_protected: false, sync_ready: true, players: [], sync_group: SYNC, ...overrides,
    }
}

const a = server(1, { player_count: 1, players: [person('100000000000000001', 'AmberFox')] })
const b = server(2, { map_name: 'CTF-BT-Bravo', region: 'Poland', player_count: 1, players: [person('100000000000000002', 'BasaltFox')] })
const free = server(3, { spectators: 1, players: [person('100000000000000003', 'Onlooker', true)] })
const GROUP: SyncedGroup = { id: 9, members: [a, b, free], listed: [a, b, free], servers: 3, playing: 2, free: 1, friends: 0 }

const answers = (entries: Record<string, 'play' | 'ask'>): PlayAnswers => new Map(Object.entries(entries))

const render = (element: ReactElement) => renderToStaticMarkup(<ThemeProvider>{element}</ThemeProvider>)

const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const buttonsOf = (markup: string) => [...markup.matchAll(/<button([^>]*)>(.*?)<\/button>/g)]
    .map(match => `${text(match[2]) || (match[1].match(/aria-label="([^"]+)"/)?.[1] ?? '')}${match[1].includes('disabled=""') ? ' (disabled)' : ''}`)

const menuOf = (together: TogetherButton | null, watch: GroupWatch | null = WATCH) =>
    groupActions(together, watch, () => undefined, () => undefined).map(action => `${action.label}${action.disabledReason === null ? '' : ' (disabled)'}`)

const READY = { signedIn: true, ownOff: false, loaded: true, gameReason: null }
const WATCH: GroupWatch = { disabledReason: null, onWatch: () => undefined }

const actions = (together: TogetherButton | null, watch: GroupWatch | null = WATCH, group: SyncedGroup = GROUP) =>
    render(<GroupActions group={group} together={together} watch={watch} selfId={null} answers={new Map()} servers={group.listed} friendIds={null} />)

describe('the group header', () => {
    const PLAY_TARGET = { id: '1', name: 'AmberFox', serverId: 'srv-1', mapName: 'x' }

    it('carries one Play together button with Watch in its menu for a group with a player who lets you in', () => {
        const together = groupButton({ answer: 'play', target: PLAY_TARGET }, READY)
        const markup = actions(together)
        expect(buttonsOf(markup)).toEqual(['Play together', GROUP_MENU])
        expect(menuOf(together)).toEqual(['Play together', 'Watch'])
        expect(groupActions(together, WATCH, () => undefined, () => undefined)[1].hint).toBe(GROUP_LINES.watchPick)
    })

    it('reads Ask to play when only asking is left, and hands the lead to Watch when nobody qualifies', () => {
        const askButton = groupButton({ answer: 'ask', target: PLAY_TARGET }, READY)
        const ask = actions(askButton)
        expect(buttonsOf(ask)).toEqual(['Ask to play', GROUP_MENU])
        expect(ask).toContain('data-tooltip="Choose a player in the group to ask."')
        const none = groupButton({ answer: null, target: null }, READY)
        expect(buttonsOf(actions(none))).toEqual(['Watch', GROUP_MENU])
        expect(menuOf(none)).toEqual(['Not joinable (disabled)', 'Watch'])
    })

    it('has no Play without the game, and no Watch without an occupied server', () => {
        expect(actions(null, null)).toBe('')
        expect(buttonsOf(actions(groupButton({ answer: null, target: null }, READY), WATCH, { ...GROUP, listed: [free] }))).toEqual(['Not joinable (disabled)'])
    })

    it('disables Watch with the reason the game cannot start', () => {
        const markup = actions(null, { ...WATCH, disabledReason: 'No valid UT99 installation found' })
        expect(buttonsOf(markup)).toEqual(['Watch (disabled)'])
        expect(markup).toContain('data-tooltip="No valid UT99 installation found"')
    })

    it('stays on one line', () => {
        expect(actions(groupButton({ answer: 'play', target: PLAY_TARGET }, READY))).not.toMatch(/flex-wrap[^"]*" data-group-actions/)
    })
})

describe('the ask picker', () => {
    it('carries the help line', () => {
        expect(text(render(<GroupPickerLine kind="ask" />))).toBe('Joining a synced group links you with everyone in it. Select a player below to ask if you can join.')
    })

    it('lists every player with their map and flag: Ask to play first, Not joinable greyed and disabled', () => {
        const markup = render(<GroupAskList players={groupPlayers(GROUP, null, answers({ '100000000000000002': 'ask' }))} onChoose={() => undefined} friendIds={null} />)
        const rows = [...markup.matchAll(/<li([^>]*)>(.*?)<\/li>/g)]
        expect(rows.map(row => row[1].match(/data-group-player-state="(\w+)"/)?.[1])).toEqual(['ask', 'none'])
        expect(text(rows[0][2])).toContain('BasaltFox')
        expect(text(rows[0][2])).toContain('Bravo')
        expect(rows[0][2]).toContain('aria-label="Poland · Certified Server #2"')
        expect(buttonsOf(rows[0][2])).toEqual(['Ask to play'])
        expect(rows[0][2]).toContain(`data-tooltip="${PLAY_LINES.askFirst}"`)
        expect(rows[1][1]).toContain('opacity-50')
        expect(text(rows[1][2])).toContain('AmberFox')
        expect(rows[1][2]).toContain('aria-label="Germany · Certified Server #1"')
        expect(buttonsOf(rows[1][2])).toEqual(['Not joinable (disabled)'])
        expect(markup).not.toContain('Onlooker')
    })

    it('offers Play together for a player who now lets you in, and says so when nobody plays', () => {
        const markup = render(<GroupAskList players={groupPlayers(GROUP, null, answers({ '100000000000000001': 'play' }))} onChoose={() => undefined} friendIds={null} />)
        expect(buttonsOf(markup)).toEqual(['Play together', 'Not joinable (disabled)'])
        expect(text(render(<GroupAskList players={[]} onChoose={() => undefined} friendIds={null} />))).toBe(GROUP_PICKER_EMPTY)
    })
})

describe('the Watch picker', () => {
    it('says you can follow every player from any of its servers', () => {
        expect(text(render(<GroupPickerLine kind="watch" />))).toBe('You can follow every player in the group from whichever server you pick.')
    })

    it('lists each server with its player, map and flag, and a Watch', () => {
        const markup = render(<GroupWatchList servers={[a, b]} onWatch={() => undefined} friendIds={null} />)
        const rows = [...markup.matchAll(/<li([^>]*)>(.*?)<\/li>/g)]
        expect(rows.map(row => row[1].match(/data-group-watch="([^"]+)"/)?.[1])).toEqual(['srv-1', 'srv-2'])
        expect(text(rows[1][2])).toContain('BasaltFox')
        expect(text(rows[1][2])).toContain('Bravo')
        expect(rows[1][2]).toContain('aria-label="Poland · Certified Server #2"')
        expect(buttonsOf(markup)).toEqual(['Watch', 'Watch'])
    })

    it('views the one player a server lists, and nobody in particular on a server with more', () => {
        expect(personToWatch(b)).toBe('100000000000000002')
        expect(personToWatch(server(4, { player_count: 1, spectators: 1, players: [person('100000000000000004', 'Cedar'), person('100000000000000005', 'Onlooker', true)] }))).toBe('100000000000000004')
        expect(personToWatch(server(5, { max_players: 4, player_count: 2, players: [person('100000000000000006', 'Dune'), person('100000000000000007', 'Ember')] }))).toBeNull()
        expect(personToWatch(server(6, { max_players: 4, player_count: 3, players: [person('100000000000000008', 'Fern')] }))).toBeNull()
        expect(personToWatch(free)).toBeNull()
    })
})

describe('the Friend icon in the group pickers', () => {
    const FRIENDS = new Set(['100000000000000002'])
    const rowsOf = (markup: string) => [...markup.matchAll(/<li([^>]*)>(.*?)<\/li>/g)].map(row => row[2])

    it('follows a friend\'s name in the Ask to play list, and no one else\'s', () => {
        const players = groupPlayers(GROUP, null, answers({ '100000000000000002': 'ask' }))
        const [friend, other] = rowsOf(render(<GroupAskList players={players} onChoose={() => undefined} friendIds={FRIENDS} />))
        expect(friend).toMatch(/>BasaltFox<\/span><span data-tooltip="Friend"><span role="img" aria-label="Friend"[^>]*data-friend-icon/)
        expect(other).toContain('AmberFox')
        expect(other).not.toContain('data-friend-icon')
        expect(render(<GroupAskList players={players} onChoose={() => undefined} friendIds={null} />)).not.toContain('data-friend-icon')
    })

    it('follows a friend\'s name in the Watch list, and no one else\'s', () => {
        const [other, friend] = rowsOf(render(<GroupWatchList servers={[a, b]} onWatch={() => undefined} friendIds={FRIENDS} />))
        expect(friend).toMatch(/>BasaltFox<\/span><span data-tooltip="Friend"><span role="img" aria-label="Friend"[^>]*data-friend-icon/)
        expect(other).not.toContain('data-friend-icon')
        expect(render(<GroupWatchList servers={[a, b]} onWatch={() => undefined} friendIds={null} />)).not.toContain('data-friend-icon')
    })

    it('puts the icon after the name, never in front of the player, and no Friend text', () => {
        const players = groupPlayers(GROUP, null, answers({ '100000000000000002': 'ask' }))
        const [friend] = rowsOf(render(<GroupAskList players={players} onChoose={() => undefined} friendIds={FRIENDS} />))
        expect(friend.match(/data-friend-icon/g)).toHaveLength(1)
        expect(friend.indexOf('data-friend-icon')).toBeGreaterThan(friend.indexOf('>BasaltFox<'))
    })
})
