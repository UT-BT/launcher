import { describe, expect, it } from 'vitest'
import type { Server, ServerPlayer, SyncedGroup } from '@/app/utils/server-utils'
import type { SyncMe } from '@/app/utils/syncMe'
import {
    GROUP_LINES, PLAY_LABELS, PLAY_LINES, choiceLine, createNonceSource, gameDisabledReason, groupButton, groupPick, groupPlayOpen,
    groupPlayers, groupServersToWatch, playAnswers, playChoices, playSteps, playTarget, preselectedChoice, relationLine, rowPick,
    showAllLabel, shownChoices, syncJoinValue, togetherButton, PICK_SHOWN,
    type PlayAnswers, type PlayPick,
} from './playTogether'

function player(id: string, name: string, spectator = false): ServerPlayer {
    return { id, name, alias: name, ping: 50, time: 0, team: 0, deaths: 0, is_spectator: spectator, active_title: null }
}

function server(n: number, overrides: Partial<Server> = {}): Server {
    return {
        id: `srv-${n}`,
        ip: `192.0.2.${n}`,
        hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (Germany)`,
        hostport: 7777,
        map_name: 'CTF-BT-Other',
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
        players: [],
        ...overrides,
    }
}

const GROUP = { id: 9, map_name: 'CTF-BT-Their', member_count: 3 }

const theirs = server(1, { map_name: 'CTF-BT-Their', player_count: 1, players: [player('42', 'Ann')], sync_group: GROUP, ping: 30 })

const labels = (servers: Server[], from: Server | null = theirs, map = 'CTF-BT-Their') =>
    playChoices(servers, from, map).map(choice => `${choice.server.id} ${choice.mark}`)

describe('the pick', () => {
    it('lists free servers in their group first, then empty servers outside any group by ping, unknown ping last', () => {
        const servers = [
            theirs,
            server(2, { ping: 90 }),
            server(3, { ping: 999 }),
            server(4, { map_name: 'CTF-BT-Their', sync_group: GROUP, ping: 120 }),
            server(5, { map_name: 'ctf-bt-their', ping: 20 }),
            server(6, { map_name: 'CTF-BT-Their', sync_group: GROUP, ping: 60 }),
            server(7),
        ]
        expect(labels(servers)).toEqual([
            'srv-6 ready',
            'srv-4 ready',
            'srv-5 on-map',
            'srv-2 switches',
            'srv-3 switches',
            'srv-7 switches',
        ])
    })

    it('leaves out occupied, password, tournament and other-type servers, and servers in another group', () => {
        const servers = [
            theirs,
            server(2, { player_count: 1, players: [player('7', 'Bob')] }),
            server(3, { password_protected: true }),
            server(4, { tournament: true }),
            server(5, { ruleset: 'casual', max_players: 12 }),
            server(6, { sync_group: { id: 3, map_name: 'CTF-BT-Else', member_count: 2 } }),
            server(7, { spectators: 2 }),
        ]
        expect(labels(servers)).toEqual(['srv-7 switches'])
    })

    it('still lists empty servers by ping when their server is not in the list', () => {
        expect(labels([server(2, { ping: 80 }), server(3, { ping: 40 })], null)).toEqual(['srv-3 switches', 'srv-2 switches'])
    })

    it('labels each choice', () => {
        const [ready, onMap, switches] = playChoices(
            [theirs, server(2, { sync_group: GROUP, map_name: 'CTF-BT-Their' }), server(3, { map_name: 'CTF-BT-Their' }), server(4)],
            theirs,
            'CTF-BT-Their',
        )
        expect(choiceLine(ready, 'CTF-BT-Their')).toBe('Ready: already linked with their group')
        expect(choiceLine(onMap, 'CTF-BT-Their')).toBe('Already on Their')
        expect(choiceLine(switches, 'CTF-BT-Their')).toBe('Switches to Their')
    })

    it('shows five, then every free server after Show all', () => {
        const choices = playChoices([theirs, ...Array.from({ length: 8 }, (_, i) => server(i + 2, { ping: 10 + i }))], theirs, 'CTF-BT-Their')
        expect(PICK_SHOWN).toBe(5)
        expect(shownChoices(choices, false).map(choice => choice.server.id)).toEqual(['srv-2', 'srv-3', 'srv-4', 'srv-5', 'srv-6'])
        expect(shownChoices(choices, true)).toHaveLength(8)
        expect(showAllLabel(choices.length)).toBe('Show all 8 free servers')
    })

    it('keeps the selected choice shown even past the first five', () => {
        const choices = playChoices([theirs, ...Array.from({ length: 8 }, (_, i) => server(i + 2, { ping: 10 + i }))], theirs, 'CTF-BT-Their')
        expect(shownChoices(choices, false, 'srv-9').map(choice => choice.server.id)).toEqual(['srv-2', 'srv-3', 'srv-4', 'srv-5', 'srv-6', 'srv-9'])
    })

    it('preselects the lowest-ping choice, or the first when no ping is known', () => {
        const choices = playChoices(
            [theirs, server(2, { sync_group: GROUP, ping: 140 }), server(3, { ping: 25 }), server(4, { ping: 60 })],
            theirs,
            'CTF-BT-Their',
        )
        expect(preselectedChoice(choices)?.server.id).toBe('srv-3')
        const unknown = playChoices([theirs, server(2, { sync_group: GROUP }), server(3)], theirs, 'CTF-BT-Their')
        expect(preselectedChoice(unknown)?.server.id).toBe('srv-2')
        expect(preselectedChoice([])).toBeNull()
    })

    it('preselects past a server that just failed', () => {
        const choices = playChoices([theirs, server(2, { ping: 20 }), server(3, { ping: 30 })], theirs, 'CTF-BT-Their')
        expect(preselectedChoice(choices, new Set(['srv-2']))?.server.id).toBe('srv-3')
    })
})

describe('the lines', () => {
    it('tells a friend they link up without asking, and anyone else that they are asked', () => {
        expect(relationLine('Ann', 'friend')).toBe('Friends link up without asking.')
        expect(relationLine('Bob', 'ask')).toBe('Bob is asked first and sees it between runs.')
    })

    it('tells you a player who lets you link up, or who said yes, is not asked again', () => {
        expect(relationLine('Bob', 'open')).toBe('You link up with Bob without asking.')
        expect(relationLine('Bob', 'accepted')).toBe('Bob said yes. You link up without a second ask.')
    })

    it('names every step, with the switch or the map already there, and the link or the ask', () => {
        expect(playSteps({ server: server(4), mapName: 'CTF-BT-Their', name: 'Ann', link: 'friend', gameOpen: false })).toEqual([
            'Holding DE 4 for you',
            'Switching DE 4 to Their',
            'Starting Unreal Tournament',
            'Linking up with Ann',
        ])
        expect(playSteps({ server: server(4, { map_name: 'ctf-bt-their' }), mapName: 'CTF-BT-Their', name: 'Bob', link: 'ask', gameOpen: false })).toEqual([
            'Holding DE 4 for you',
            'DE 4 is already on Their',
            'Starting Unreal Tournament',
            'Asking Bob to link up',
        ])
    })

    it('links up without a second ask once they said yes, or when they let you', () => {
        for (const link of ['accepted', 'open'] as const) {
            expect(playSteps({ server: server(4), mapName: 'CTF-BT-Their', name: 'Bob', link, gameOpen: false })[3]).toBe('Linking up with Bob')
        }
    })

    it('sends the link to the game instead of starting it when the game is already open', () => {
        const open = playSteps({ server: server(4), mapName: 'CTF-BT-Their', name: 'Ann', link: 'friend', gameOpen: true })
        expect(open[2]).toBe('Sending the link to Unreal Tournament')
        expect(open).not.toContain('Starting Unreal Tournament')
        expect(playSteps({ server: server(4), mapName: 'CTF-BT-Their', name: 'Ann', link: 'friend', gameOpen: false })[2]).toBe('Starting Unreal Tournament')
    })
})

describe('who Play together aims at', () => {
    const friends = new Set(['8'])
    const answers = (entries: Record<string, 'play' | 'ask'>): PlayAnswers => new Map(Object.entries(entries))

    it('reads who you can play with from your sync data', () => {
        expect(playAnswers(null)).toBeNull()
        const data = { joinable: [{ id: '5', answer: 'play' }, { id: '8', answer: 'ask' }] } as SyncMe
        expect(playAnswers(data)).toEqual(new Map([['5', 'play'], ['8', 'ask']]))
    })

    it('a row aims at its player with their answer', () => {
        const row = server(3, { player_count: 1, players: [player('5', 'Cid')] })
        const target = { id: '5', name: 'Cid', serverId: 'srv-3', mapName: 'CTF-BT-Other' }
        expect(rowPick(row, null, null, answers({ 5: 'play' }))).toEqual({ answer: 'play', target })
        expect(rowPick(row, null, null, answers({ 5: 'ask' }))).toEqual({ answer: 'ask', target })
        expect(rowPick(row, null, null, answers({}))).toEqual({ answer: null, target: null })
        expect(rowPick(row, null, null, answers({ 6: 'play' }))).toEqual({ answer: null, target: null })
    })

    it('a row picks a friend first, then play, then ask, never a spectator or you', () => {
        const multi = server(2, {
            player_count: 4,
            max_players: 12,
            players: [player('4', 'Bea'), player('5', 'Cid'), player('8', 'Dee'), player('9', 'Eve', true)],
        })
        const all = answers({ 4: 'ask', 5: 'play', 8: 'play', 9: 'play' })
        expect(rowPick(multi, friends, null, all)).toEqual({ answer: 'play', target: { id: '8', name: 'Dee', serverId: 'srv-2', mapName: 'CTF-BT-Other' } })
        expect(rowPick(multi, null, null, all)?.target?.id).toBe('5')
        expect(rowPick(multi, null, null, answers({ 4: 'ask', 9: 'play' }))).toEqual({ answer: 'ask', target: expect.objectContaining({ id: '4' }) })
        expect(rowPick(multi, friends, null, answers({ 4: 'ask' }))?.target?.id).toBe('4')
        expect(rowPick(server(3, { player_count: 1, players: [player('5', 'Cid')] }), null, '5', all)).toBeNull()
        expect(rowPick(server(3, { spectators: 1, players: [player('9', 'Eve', true)] }), null, null, all)).toBeNull()
    })

    it('never aims at a player without an account id', () => {
        const all = answers({ 0: 'play' })
        expect(rowPick(server(3, { player_count: 1, players: [player('0', 'Guest')] }), null, null, all)).toBeNull()
        expect(rowPick(server(3, { player_count: 1, players: [player('', 'Guest')] }), null, null, all)).toBeNull()
    })

    it('a group header picks the best player across the group: a friend, then play, then ask', () => {
        const a = server(2, { player_count: 1, players: [player('4', 'Bea')], sync_group: GROUP })
        const b = server(3, { player_count: 1, players: [player('5', 'Cid')], sync_group: GROUP })
        const c = server(5, { player_count: 1, players: [player('8', 'Dee')], sync_group: GROUP })
        const group: SyncedGroup = { id: 9, members: [a, b, c], listed: [a, b, c, server(4, { sync_group: GROUP })], servers: 4, playing: 3, free: 1, friends: 1 }
        expect(groupPick(group, friends, null, answers({ 4: 'ask', 5: 'play', 8: 'play' }))).toEqual({
            answer: 'play', target: { id: '8', name: 'Dee', serverId: 'srv-5', mapName: 'CTF-BT-Other' },
        })
        expect(groupPick(group, friends, null, answers({ 4: 'ask', 5: 'play' }))?.target?.id).toBe('5')
        expect(groupPick(group, null, null, answers({ 4: 'play', 5: 'play' }))?.target?.id).toBe('4')
        expect(groupPick(group, friends, null, answers({ 4: 'ask' }))).toEqual({ answer: 'ask', target: expect.objectContaining({ id: '4', serverId: 'srv-2' }) })
        expect(groupPick(group, friends, null, answers({}))).toEqual({ answer: null, target: null })
        expect(groupPick({ ...group, listed: [server(4, { sync_group: GROUP })] }, friends, null, answers({ 4: 'play' }))).toBeNull()
    })

    it('a dock friend aims at their server and map', () => {
        expect(playTarget({ id: '8', name: 'Dee', playing: { server_id: 'srv-2', map_name: 'CTF-BT-Their', spectator: false } }))
            .toEqual({ id: '8', name: 'Dee', serverId: 'srv-2', mapName: 'CTF-BT-Their' })
        expect(playTarget({ id: '8', name: 'Dee', playing: { server_id: 'srv-2', map_name: 'CTF-BT-Their', spectator: true } })).toBeNull()
        expect(playTarget({ id: '8', name: 'Dee', playing: null })).toBeNull()
    })
})

describe('the Servers page button', () => {
    const target = { id: '5', name: 'Cid', serverId: 'srv-3', mapName: 'CTF-BT-Other' }
    const PLAY: PlayPick = { answer: 'play', target }
    const ASK: PlayPick = { answer: 'ask', target }
    const NONE: PlayPick = { answer: null, target: null }
    const READY = { signedIn: true, ownOff: false, loaded: true, gameReason: null }

    it('reads Play together for a player you can play with, and opens the picker', () => {
        expect(togetherButton(PLAY, READY)).toEqual({
            label: PLAY_LABELS.together, tooltip: PLAY_LINES.together, disabledReason: null, open: { target, ask: false },
        })
    })

    it('reads Ask to play for a player who asks first, and opens the ask', () => {
        expect(togetherButton(ASK, READY)).toEqual({
            label: PLAY_LABELS.ask, tooltip: PLAY_LINES.askFirst, disabledReason: null, open: { target, ask: true },
        })
    })

    it('reads Not joinable, disabled, when nobody qualifies', () => {
        const button = togetherButton(NONE, READY)
        expect(button).toEqual({ label: 'Not joinable', tooltip: PLAY_LINES.notJoinable, disabledReason: PLAY_LINES.notJoinable, open: null })
    })

    it('keeps its label but is disabled when the game cannot start', () => {
        const button = togetherButton(ASK, { ...READY, gameReason: 'No valid UT99 installation found' })
        expect(button.label).toBe('Ask to play')
        expect(button.disabledReason).toBe('No valid UT99 installation found')
    })

    it('stays Play together, disabled, signed out, with your own Sync Privacy Off, or before your sync data lands', () => {
        for (const pick of [PLAY, ASK, NONE]) {
            expect(togetherButton(pick, { ...READY, signedIn: false })).toEqual({
                label: PLAY_LABELS.together, tooltip: PLAY_LINES.signedOut, disabledReason: PLAY_LINES.signedOut, open: null,
            })
            expect(togetherButton(pick, { ...READY, ownOff: true })).toEqual({
                label: PLAY_LABELS.together, tooltip: PLAY_LINES.ownOff, disabledReason: PLAY_LINES.ownOff, open: null,
            })
            expect(togetherButton(pick, { ...READY, loaded: false })).toEqual({
                label: PLAY_LABELS.together, tooltip: PLAY_LINES.checking, disabledReason: PLAY_LINES.checking, open: null,
            })
        }
    })
})

describe('one Play and one Watch per synced group', () => {
    const answers = (entries: Record<string, 'play' | 'ask'>): PlayAnswers => new Map(Object.entries(entries))
    const READY = { signedIn: true, ownOff: false, loaded: true, gameReason: null }
    const a = server(2, { map_name: 'CTF-BT-Alpha', player_count: 1, players: [player('4', 'Bea'), player('7', 'Spec', true)], sync_group: GROUP })
    const b = server(3, { map_name: 'CTF-BT-Bravo', player_count: 1, players: [player('5', 'Cid')], sync_group: GROUP })
    const c = server(5, { map_name: 'CTF-BT-Charlie', player_count: 1, players: [player('8', 'Dee')], sync_group: GROUP })
    const free = server(4, { spectators: 1, players: [player('6', 'Onlooker', true)], sync_group: GROUP })
    const group: SyncedGroup = { id: 9, members: [a, b], listed: [a, b, c, free], servers: 4, playing: 3, free: 1, friends: 0 }
    const buttonFor = (entries: Record<string, 'play' | 'ask'>) =>
        groupButton(groupPick(group, null, null, answers(entries))!, READY)

    it('goes straight into Play together through a play member, even in a group where others ask first', () => {
        const button = buttonFor({ 4: 'ask', 5: 'play', 8: 'ask' })
        expect(button.label).toBe(PLAY_LABELS.together)
        expect(groupPlayOpen(button)).toEqual({ kind: 'together', target: { id: '5', name: 'Cid', serverId: 'srv-3', mapName: 'CTF-BT-Bravo' } })
    })

    it('reads Ask to play when nobody lets you in directly, and opens the player picker instead of asking anyone', () => {
        const button = buttonFor({ 4: 'ask', 8: 'ask' })
        expect(button.label).toBe(PLAY_LABELS.ask)
        expect(button.tooltip).toBe(GROUP_LINES.askPick)
        expect(groupPlayOpen(button)).toEqual({ kind: 'pick' })
    })

    it('reads Not joinable, disabled, when nobody qualifies, and opens nothing', () => {
        const button = buttonFor({})
        expect(button).toEqual(expect.objectContaining({ label: PLAY_LABELS.none, disabledReason: PLAY_LINES.notJoinable }))
        expect(groupPlayOpen(button)).toBeNull()
    })

    it('opens nothing while disabled, whatever the answer', () => {
        const button = groupButton(groupPick(group, null, null, answers({ 5: 'play' }))!, { ...READY, gameReason: 'No valid UT99 installation found' })
        expect(button.label).toBe(PLAY_LABELS.together)
        expect(groupPlayOpen(button)).toBeNull()
        expect(groupPlayOpen(groupButton({ answer: 'ask', target: { id: '4', name: 'Bea', serverId: 'srv-2', mapName: 'x' } }, { ...READY, signedIn: false }))).toBeNull()
    })

    it('lists every player in the group with their map, server and answer, the ones you can join first, never a spectator or you', () => {
        const listed = groupPlayers(group, '8', answers({ 5: 'ask' }))
        expect(listed.map(entry => [entry.player.id, entry.server.id, entry.answer])).toEqual([
            ['5', 'srv-3', 'ask'],
            ['4', 'srv-2', null],
        ])
        expect(listed[0].target).toEqual({ id: '5', name: 'Cid', serverId: 'srv-3', mapName: 'CTF-BT-Bravo' })
        expect(listed[1].target).toBeNull()
    })

    it('keeps group order among the players you can join, and a player without an account id is not joinable', () => {
        const guest = server(6, { player_count: 1, players: [player('0', 'Guest')], sync_group: GROUP })
        const listed = groupPlayers({ ...group, listed: [a, b, c, guest] }, null, answers({ 4: 'ask', 8: 'ask', 0: 'ask' }))
        expect(listed.map(entry => `${entry.player.name} ${entry.answer}`)).toEqual(['Bea ask', 'Dee ask', 'Cid null', 'Guest null'])
    })

    it('lists the occupied servers of the whole group to watch, also those the filters hide', () => {
        expect(groupServersToWatch(group).map(s => s.id)).toEqual(['srv-2', 'srv-3', 'srv-5'])
    })

    it('carries the help lines', () => {
        expect(GROUP_LINES.help).toBe(
            'Joining a synced group links you with everyone in it. If anyone in it lets you in directly, you go straight in; otherwise you ask one player, and only they are asked.',
        )
        expect(GROUP_LINES.watch).toBe('You can follow every player in the group from whichever server you pick.')
    })
})

describe('the join option and the buttons', () => {
    it('joins the other player with a fresh nonce from 1 to 999 999 999, never the same twice in a row', () => {
        const values = [0, 0, 41, 999_999_998]
        const next = createNonceSource(() => values.shift() ?? 7)
        expect(next()).toBe(1)
        expect(next()).toBe(42)
        expect(next()).toBe(999_999_999)
        expect(syncJoinValue('123456789012345678', 4821)).toBe('123456789012345678-4821')
    })

    it('says why the game cannot start', () => {
        expect(gameDisabledReason('valid')).toBeNull()
        expect(gameDisabledReason('no-install')).toBe('No valid UT99 installation found')
        expect(gameDisabledReason('unsupported')).toBe('Unsupported game version')
        expect(gameDisabledReason(null)).toBe('Checking your UT99 installation')
        expect(gameDisabledReason(undefined)).toBe('Checking your UT99 installation')
    })
})
