import { describe, expect, it } from 'vitest'
import type { Server, ServerPlayer, SyncedGroup } from '@/app/utils/server-utils'
import type { SyncMe } from '@/app/utils/syncMe'
import {
    GAME_STEP, GROUP_LINES, PLAY_LABELS, PLAY_LINES, choiceLine, createNonceSource, gameDisabledReason, groupButton, groupPick, groupPlayOpen,
    groupPlayers, groupServersToWatch, linkConfirmed, pickInRegion, playAnswers, playChoices, playSteps, playTarget, relationLine, retryLine,
    rowPick, stepText, syncJoinValue, togetherButton,
    type PlayAnswers, type PlayPick,
} from './playTogether'
import { regionGroups } from './regionPicker'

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
        sync_ready: true,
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

    it('never offers a server that is not ready for Play together, even in their group or on their map', () => {
        const servers = [
            theirs,
            server(2, { sync_ready: false }),
            server(3, { sync_ready: false, sync_group: GROUP, map_name: 'CTF-BT-Their' }),
            server(4, { sync_ready: false, map_name: 'CTF-BT-Their' }),
            server(5),
        ]
        expect(labels(servers)).toEqual(['srv-5 switches'])
        expect(labels(servers.slice(0, 4))).toEqual([])
    })

    it('drops a region whose servers are none of them ready, and holds the ready one in a mixed region', () => {
        const norway = (n: number, overrides: Partial<Server> = {}) =>
            server(n, { region: 'Norway', hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (Norway)`, ...overrides })
        const choices = playChoices(
            [theirs, norway(2, { sync_ready: false, ping: 10 }), norway(3, { sync_ready: false, ping: 20 }), server(4, { sync_ready: false }), server(5, { ping: 60 })],
            theirs,
            'CTF-BT-Their',
        )
        const regions = regionGroups(choices)
        expect(regions.map(region => region.name)).toEqual(['Germany'])
        expect(regions[0].items.map(choice => choice.server.id)).toEqual(['srv-5'])
        expect(pickInRegion(regions[0].items, new Set(), () => 0)?.server.id).toBe('srv-5')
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

    it('picks a server already linked with their group first, the lowest ping of them', () => {
        const choices = playChoices(
            [theirs, server(2, { map_name: 'CTF-BT-Their', ping: 10 }), server(3, { sync_group: GROUP, ping: 90 }), server(4, { sync_group: GROUP, ping: 40 })],
            theirs,
            'CTF-BT-Their',
        )
        expect(pickInRegion(choices, new Set(), () => 0.99)?.server.id).toBe('srv-4')
    })

    it('then one already on their map', () => {
        const choices = playChoices(
            [theirs, server(2, { ping: 10 }), server(3, { map_name: 'CTF-BT-Their', ping: 80 }), server(4, { map_name: 'CTF-BT-Their', ping: 30 })],
            theirs,
            'CTF-BT-Their',
        )
        expect(pickInRegion(choices, new Set(), () => 0)?.server.id).toBe('srv-4')
    })

    it('then a random free one, from the random source', () => {
        const choices = playChoices([theirs, server(2, { ping: 10 }), server(3, { ping: 20 }), server(4, { ping: 30 })], theirs, 'CTF-BT-Their')
        expect(pickInRegion(choices, new Set(), () => 0)?.server.id).toBe('srv-2')
        expect(pickInRegion(choices, new Set(), () => 0.5)?.server.id).toBe('srv-3')
        expect(pickInRegion(choices, new Set(), () => 0.999)?.server.id).toBe('srv-4')
        expect(pickInRegion(choices, new Set(), () => 1)?.server.id).toBe('srv-4')
    })

    it('skips servers that failed, and has nothing left once every one did', () => {
        const choices = playChoices(
            [theirs, server(2, { sync_group: GROUP }), server(3, { map_name: 'CTF-BT-Their' }), server(4), server(5)],
            theirs,
            'CTF-BT-Their',
        )
        expect(pickInRegion(choices, new Set(['srv-2']), () => 0)?.server.id).toBe('srv-3')
        expect(pickInRegion(choices, new Set(['srv-2', 'srv-3']), () => 0.6)?.server.id).toBe('srv-5')
        expect(pickInRegion(choices, new Set(['srv-2', 'srv-3', 'srv-4', 'srv-5']), () => 0)).toBeNull()
    })

    it('says it is trying another server in the region', () => {
        expect(retryLine('Germany')).toBe('Trying another server in Germany…')
    })
})

describe('the lines', () => {
    it('says what you get under the map for a friend, an Open player and before an answer', () => {
        for (const link of ['friend', 'open', 'ask'] as const) {
            expect(relationLine('Ann', link)).toBe('You will get your own server to play this map together with them.')
        }
        expect(PLAY_LINES.ownServer).toBe('You will get your own server to play this map together with them.')
    })

    it('says who accepted and asks you to pick a server after a yes', () => {
        expect(relationLine('Bob', 'accepted')).toBe('Bob accepted your request! Select a server below to link up.')
    })

    it('has no separate explanation paragraph any more', () => {
        expect(PLAY_LINES).not.toHaveProperty('explanation')
    })

    it('says the link is confirmed, or that the game has it when time runs out', () => {
        expect(PLAY_LINES.linked).toBe("You're linked with the group. Have fun!")
        expect(PLAY_LINES.inGame).toBe('Unreal Tournament has the link. You link up once you spawn.')
    })

    it('names every step with a map switch and the game closed', () => {
        expect(playSteps({ server: server(4), mapName: 'CTF-BT-Their', gameOpen: false })).toEqual([
            { text: 'Putting a hold on the server for you', ongoing: true },
            { text: 'Switching the server to Their', ongoing: true },
            { text: 'Starting Unreal Tournament', ongoing: true },
            { text: 'Linking together with the group', ongoing: true },
        ])
    })

    it('says the server is already on the map, as a finished fact, when it is', () => {
        expect(playSteps({ server: server(4, { map_name: 'ctf-bt-their' }), mapName: 'CTF-BT-Their', gameOpen: false })[1])
            .toEqual({ text: 'The server is already on Their', ongoing: false })
    })

    it('switches the running game to the server instead of starting it when the game is open', () => {
        const open = playSteps({ server: server(4), mapName: 'CTF-BT-Their', gameOpen: true }).map(step => step.text)
        expect(open[2]).toBe('Switching your game to the server')
        expect(open).not.toContain('Starting Unreal Tournament')
        expect(GAME_STEP).toEqual({ start: 'Starting Unreal Tournament', open: 'Switching your game to the server' })
    })

    it('puts the trailing dots on the current step only', () => {
        const [hold, , , link] = playSteps({ server: server(4), mapName: 'CTF-BT-Their', gameOpen: false })
        expect(stepText(hold, true)).toBe('Putting a hold on the server for you…')
        expect(stepText(hold, false)).toBe('Putting a hold on the server for you')
        expect(stepText(link, true)).toBe('Linking together with the group…')
        expect(stepText({ text: 'The server is already on Their', ongoing: false }, true)).toBe('The server is already on Their')
    })
})

describe('the confirmed link', () => {
    const SELF = '900000000000000007'
    const target = { id: '8', name: 'Ann', serverId: 'srv-1', mapName: 'CTF-BT-Their' }
    const group = (id: number) => ({ id, map_name: 'CTF-BT-Their', member_count: 2 })
    const theirs = server(1, { player_count: 1, players: [player('8', 'Ann')], sync_group: group(9) })
    const mine = (overrides: Partial<Server>) => server(2, { player_count: 1, players: [player(SELF, 'Me')], sync_group: group(9), ...overrides })

    it('is done when the chosen server lists you as a player and is in their server\'s group', () => {
        expect(linkConfirmed([theirs, mine({})], 'srv-2', SELF, target)).toBe(true)
    })

    it('finds their server by the player first, so a move to another group server still counts', () => {
        const moved = server(3, { player_count: 1, players: [player('8', 'Ann')], sync_group: group(9) })
        expect(linkConfirmed([server(1), moved, mine({})], 'srv-2', SELF, target)).toBe(true)
    })

    it('still waits while you are missing from the chosen server, or only spectate it', () => {
        expect(linkConfirmed([theirs, mine({ players: [], player_count: 0 })], 'srv-2', SELF, target)).toBe(false)
        expect(linkConfirmed([theirs, mine({ players: [player(SELF, 'Me', true)] })], 'srv-2', SELF, target)).toBe(false)
        expect(linkConfirmed([theirs, mine({})], 'srv-2', null, target)).toBe(false)
    })

    it('still waits while the chosen server is in another group or in none', () => {
        expect(linkConfirmed([theirs, mine({ sync_group: group(4) })], 'srv-2', SELF, target)).toBe(false)
        expect(linkConfirmed([theirs, mine({ sync_group: null })], 'srv-2', SELF, target)).toBe(false)
    })

    it('still waits while their server has no group, or is gone from the list', () => {
        expect(linkConfirmed([{ ...theirs, sync_group: null }, mine({ sync_group: null })], 'srv-2', SELF, target)).toBe(false)
        expect(linkConfirmed([mine({})], 'srv-2', SELF, target)).toBe(false)
    })

    it('still waits while the chosen server is gone from the list', () => {
        expect(linkConfirmed([theirs], 'srv-2', SELF, target)).toBe(false)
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
        expect(playTarget({ id: '8', name: 'Dee', playing: { server_id: 'srv-2', map_name: 'CTF-BT-Their', spectator: false }, online: false }))
            .toEqual({ id: '8', name: 'Dee', serverId: 'srv-2', mapName: 'CTF-BT-Their' })
        expect(playTarget({ id: '8', name: 'Dee', playing: { server_id: 'srv-2', map_name: 'CTF-BT-Their', spectator: true }, online: false })).toBeNull()
        expect(playTarget({ id: '8', name: 'Dee', playing: null, online: true })).toBeNull()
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
        expect(GROUP_LINES.help).toBe('Joining a synced group links you with everyone in it. Select a player below to ask if you can join.')
        expect(GROUP_LINES.askPick).toBe('Choose a player in the group to ask.')
        expect(GROUP_LINES.watch).toBe('You can follow every player in the group from whichever server you pick.')
    })

    it('has no semicolons in any line of the Play with window or the group pickers', () => {
        const lines = [...Object.values(PLAY_LINES), ...Object.values(GROUP_LINES), ...Object.values(GAME_STEP)]
        for (const line of lines) expect(line).not.toContain(';')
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
