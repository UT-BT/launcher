import { describe, expect, it, vi } from 'vitest'
import { FLOW_MESSAGES, LINK_POLL_MS } from '@/app/utils/playTogetherFlow'
import type { Server, ServerPlayer } from '@/app/utils/server-utils'
import { SyncMeError, type SyncFriend, type SyncMe } from '@/app/utils/syncMe'
import {
    PARTNER_CHECK_MS, dailyMapChoices, dailyMapPartner, dailyMapRegion, dailyMapSteps, installationStatusOf, playButton, runDailyMapPlay,
    type DailyPlayDeps, type DailyPlayRequest, type DailyPlayRun,
} from './dailyMapPlay'
import { regionGroups } from './regionPicker'

const MAP = 'CTF-BT-Example'
const ME = '900'
const VIEWER = { selfId: ME, mapName: MAP }

function player(id: string, name: string, spectator = false): ServerPlayer {
    return { id, name, alias: name, ping: 50, time: 0, team: 0, deaths: 0, is_spectator: spectator, active_title: null }
}

function server(n: number, overrides: Partial<Server> = {}): Server {
    return {
        id: `srv-${n}`, ip: `192.0.2.${n}`, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (Germany)`, hostport: 7777,
        map_name: 'CTF-BT-Other', player_count: 0, max_players: 1, spectators: 0, time_limit_minutes: 0, remaining_time_seconds: 0,
        goal_team_score: 0, red_team_score: 0, blue_team_score: 0, certified_records: true, ruleset: 'certified', region: 'Germany',
        tournament: false, password_protected: false, sync_ready: true, players: [], ...overrides,
    }
}

const playing = (n: number, who: ServerPlayer, overrides: Partial<Server> = {}) =>
    server(n, { map_name: MAP, player_count: 1, players: [who], ...overrides })

const friend = (id: string, name: string): SyncFriend => ({ id, name, playing: null, online: false })

function syncMe(overrides: Partial<SyncMe> = {}): SyncMe {
    return { mode: 2, max_list: null, friends: [], requests: { received: [], sent: [] }, blocked: [], joinable: [], ...overrides }
}

const ALPHA = player('101', 'Alpha')
const BRAVO = player('102', 'Bravo')

describe('the partner', () => {
    it('is a friend first, then anyone, among the players on this map who can be joined without asking', () => {
        const servers = [playing(1, ALPHA), playing(2, BRAVO)]
        const joinable = [{ id: '101', answer: 'play' as const }, { id: '102', answer: 'play' as const }]
        expect(dailyMapPartner(servers, syncMe({ joinable, friends: [friend('102', 'Bravo')] }), VIEWER))
            .toEqual({ id: '102', name: 'Bravo', serverId: 'srv-2', mapName: MAP })
        expect(dailyMapPartner(servers, syncMe({ joinable }), VIEWER)?.name).toBe('Alpha')
    })

    it('is never someone who must be asked, a friend included', () => {
        const servers = [playing(1, ALPHA), playing(2, BRAVO)]
        const friends = [friend('101', 'Alpha')]
        expect(dailyMapPartner(servers, syncMe({ friends, joinable: [{ id: '101', answer: 'ask' }] }), VIEWER)).toBeNull()
        expect(dailyMapPartner(servers, syncMe({ friends, joinable: [{ id: '101', answer: 'ask' }, { id: '102', answer: 'play' }] }), VIEWER)?.name).toBe('Bravo')
        expect(dailyMapPartner(servers, syncMe({ friends }), VIEWER)).toBeNull()
    })

    it.each([
        ['on another map', [playing(1, ALPHA, { map_name: 'CTF-BT-Other' })]],
        ['spectating', [playing(1, player('101', 'Alpha', true))]],
        ['on a casual server, which can not link with a certified one', [playing(1, ALPHA, { ruleset: 'casual' })]],
        ['on a tournament server', [playing(1, ALPHA, { tournament: true })]],
    ])('is not a player %s', (_where, servers) => {
        expect(dailyMapPartner(servers, syncMe({ joinable: [{ id: '101', answer: 'play' }] }), VIEWER)).toBeNull()
    })

    it('is never yourself', () => {
        expect(dailyMapPartner([playing(1, player(ME, 'Me'))], syncMe({ joinable: [{ id: ME, answer: 'play' }] }), VIEWER)).toBeNull()
    })

    it('is nobody while your own Sync Privacy is Off or your sync data is not there', () => {
        const joinable = [{ id: '101', answer: 'play' as const }]
        expect(dailyMapPartner([playing(1, ALPHA)], syncMe({ mode: 4, joinable }), VIEWER)).toBeNull()
        expect(dailyMapPartner([playing(1, ALPHA)], null, VIEWER)).toBeNull()
    })

    it('can be looked up again by id, whatever server of the map they moved to', () => {
        const joinable = [{ id: '101', answer: 'play' as const }, { id: '102', answer: 'play' as const }]
        const servers = [playing(1, ALPHA), playing(3, BRAVO)]
        expect(dailyMapPartner(servers, syncMe({ joinable }), VIEWER, '102')?.serverId).toBe('srv-3')
        expect(dailyMapPartner([playing(1, ALPHA)], syncMe({ joinable }), VIEWER, '102')).toBeNull()
    })
})

describe('the servers to choose from', () => {
    const ids = (servers: Server[], partner: Parameters<typeof dailyMapChoices>[1] = null) =>
        dailyMapChoices(servers, partner, MAP).map(choice => `${choice.server.id} ${choice.mark}`)

    it('are never casual, occupied, password-protected, tournament or not ready for Sync', () => {
        const servers = [
            server(1, { ruleset: 'casual', max_players: 12 }),
            server(2, { player_count: 1, players: [ALPHA] }),
            server(3, { password_protected: true }),
            server(4, { tournament: true }),
            server(5, { sync_ready: false }),
            server(6),
        ]
        expect(ids(servers)).toEqual(['srv-6 switches'])
    })

    it('hold the free servers already linked with the partner, and none of another group', () => {
        const group = { id: 9, map_name: MAP, member_count: 2 }
        const servers = [
            playing(1, ALPHA, { sync_group: group }),
            server(2, { map_name: MAP, sync_group: group }),
            server(3, { map_name: MAP, sync_group: { ...group, id: 10 } }),
            server(4),
        ]
        const partner = { id: '101', name: 'Alpha', serverId: 'srv-1', mapName: MAP }
        expect(ids(servers, partner)).toEqual(['srv-2 ready', 'srv-4 switches'])
        expect(ids(servers)).toEqual(['srv-4 switches'])
    })
})

describe('the region a click uses', () => {
    const regionOf = (servers: Server[]) => dailyMapRegion(regionGroups(dailyMapChoices(servers, null, MAP)))?.name ?? null
    const poland = (n: number, overrides: Partial<Server> = {}) => server(n, { region: 'Poland', ...overrides })

    it('is the one with the lowest ping, not the one with the most servers', () => {
        expect(regionOf([server(1, { ping: 60 }), server(2, { ping: 55 }), poland(3, { ping: 30 })])).toBe('Poland')
        expect(regionOf([server(1, { ping: 20 }), poland(2, { ping: 30 })])).toBe('Germany')
    })

    it('counts only servers that are free', () => {
        expect(regionOf([server(1, { ping: 60 }), poland(2, { ping: 30, player_count: 1, players: [ALPHA] })])).toBe('Germany')
    })

    it('is left to the player when no ping is known, unless there is only one region', () => {
        expect(regionOf([server(1), poland(2, { ping: 999 })])).toBeNull()
        expect(regionOf([server(1), server(2)])).toBe('Germany')
        expect(regionOf([])).toBeNull()
    })
})

describe('the button', () => {
    const partner = { id: '101', name: 'Alpha', serverId: 'srv-1', mapName: MAP }

    it('says whether you play with someone', () => {
        expect(playButton({ signedIn: true, installation: 'valid', partnerChecked: true, partner })).toEqual({ label: 'Play with Alpha', disabled: false, reason: null })
        expect(playButton({ signedIn: true, installation: 'valid', partnerChecked: true, partner: null })).toEqual({ label: 'Play', disabled: false, reason: null })
    })

    it('is disabled with its reason while signed out or without a working game', () => {
        expect(playButton({ signedIn: false, installation: 'no-install', partnerChecked: true, partner: null }))
            .toEqual({ label: 'Play', disabled: true, reason: 'Sign in to play the Map of the Day.' })
        expect(playButton({ signedIn: true, installation: 'no-install', partnerChecked: true, partner }))
            .toEqual({ label: 'Play', disabled: true, reason: 'No valid UT99 installation found' })
        expect(playButton({ signedIn: true, installation: 'unsupported', partnerChecked: true, partner: null }))
            .toEqual({ label: 'Play', disabled: true, reason: 'Unsupported game version' })
    })

    it('waits without a line of text while the installation is still being checked', () => {
        expect(playButton({ signedIn: true, installation: null, partnerChecked: true, partner: null })).toEqual({ label: 'Play', disabled: true, reason: null })
    })

    it('waits the same way until it is known whether you can play with someone', () => {
        expect(playButton({ signedIn: true, installation: 'valid', partnerChecked: false, partner: null })).toEqual({ label: 'Play', disabled: true, reason: null })
        expect(playButton({ signedIn: true, installation: 'no-install', partnerChecked: false, partner: null }).reason).toBe('No valid UT99 installation found')
        expect(playButton({ signedIn: false, installation: 'valid', partnerChecked: false, partner: null }).reason).toBe('Sign in to play the Map of the Day.')
    })

    it('reads the installation the way the rest of the app does', () => {
        expect(installationStatusOf({ valid: true, version: '469d' })).toBe('valid')
        expect(installationStatusOf({ valid: true, version: 'Unsupported' })).toBe('unsupported')
        expect(installationStatusOf({ valid: false })).toBe('no-install')
    })
})

describe('the steps', () => {
    it('end with the start of the game alone, and with the link when you play with someone', () => {
        const step = { server: server(1), mapName: MAP, gameOpen: false }
        expect(dailyMapSteps({ ...step, linked: false }).map(({ text }) => text)).toEqual([
            'Putting a hold on the server for you', 'Switching the server to Example', 'Starting Unreal Tournament',
        ])
        expect(dailyMapSteps({ ...step, gameOpen: true, linked: true }).map(({ text }) => text)).toEqual([
            'Putting a hold on the server for you', 'Switching the server to Example', 'Switching your game to the server',
            'Linking together with the group',
        ])
    })
})

describe('Play after the click', () => {
    const HOLD = '0123456789abcdef'
    const ALPHA_THERE = playing(1, ALPHA)
    const PARTNER = { id: '101', name: 'Alpha', serverId: 'srv-1', mapName: MAP }
    const CAN_JOIN = syncMe({ joinable: [{ id: '101', answer: 'play' }] })
    const MUST_ASK = syncMe({ friends: [friend('101', 'Alpha')], joinable: [{ id: '101', answer: 'ask' }] })
    const taken = () => Promise.reject(new SyncMeError(409, 'taken'))

    function fakeDeps(overrides: Partial<DailyPlayDeps> = {}) {
        let clock = 0
        return {
            createHold: vi.fn(async () => ({ hold: HOLD, state: 'ready' as const })),
            readHold: vi.fn(async () => ({ state: 'ready' as const, reason: null })),
            launch: vi.fn(async () => ({ status: 'launched' as const })),
            readServers: vi.fn(async () => [ALPHA_THERE]),
            readSync: vi.fn(async () => CAN_JOIN),
            sleep: vi.fn(async (ms: number) => {
                if (ms === PARTNER_CHECK_MS) return new Promise<void>(() => undefined)
                clock += ms
            }),
            now: () => clock,
            nonce: () => 7,
            random: () => 0,
            ...overrides,
        } satisfies DailyPlayDeps
    }

    const FREE = [server(2, { ping: 20 }), server(3, { ping: 21 }), server(4, { ping: 22 }), server(5, { ping: 23 })]

    function requestFor(partner: DailyPlayRequest['partner'], servers = FREE): DailyPlayRequest {
        const [region] = regionGroups(dailyMapChoices(servers, partner, MAP))
        return { viewer: VIEWER, partner, region, specific: null }
    }

    async function play(deps: DailyPlayDeps, request: DailyPlayRequest, signal = new AbortController().signal) {
        const changes: Partial<DailyPlayRun>[] = []
        const result = await runDailyMapPlay(deps, request, change => changes.push(change), signal)
        const last = changes.reduce<Partial<DailyPlayRun>>((run, change) => ({ ...run, ...change }), {})
        return { result, changes, last }
    }

    it('without a partner starts the game with the hold and no link', async () => {
        const deps = fakeDeps()
        const { result, last } = await play(deps, requestFor(null))
        expect(deps.createHold).toHaveBeenCalledWith({ serverId: 'srv-2', mapName: MAP }, expect.any(AbortSignal))
        expect(vi.mocked(deps.launch).mock.calls).toStrictEqual([[FREE[0], { syncHold: HOLD }]])
        expect(deps.readServers).not.toHaveBeenCalled()
        expect(deps.readSync).not.toHaveBeenCalled()
        expect(result).toEqual({ status: 'finished' })
        expect(last).toMatchObject({ phase: 'started', done: 3 })
    })

    it('with a partner starts it with the hold and the link, and ends when the list shows both together', async () => {
        const group = { id: 9, map_name: MAP, member_count: 2 }
        const lists = [
            [ALPHA_THERE],
            [playing(1, ALPHA, { sync_group: group })],
            [playing(1, ALPHA, { sync_group: group }), playing(2, player(ME, 'Me'), { sync_group: group })],
        ]
        const deps = fakeDeps({ readServers: vi.fn(async () => lists.length > 1 ? lists.shift()! : lists[0]) })
        const { result, changes, last } = await play(deps, requestFor(PARTNER))
        expect(vi.mocked(deps.launch).mock.calls).toStrictEqual([[FREE[0], { syncHold: HOLD, syncJoin: '101-7' }]])
        expect(result).toEqual({ status: 'finished' })
        expect(changes.map(change => change.phase).filter(Boolean)).toEqual(['running', 'linking', 'linked'])
        expect(last.done).toBe(4)
        expect(deps.now()).toBe(2 * LINK_POLL_MS)
    })

    it('says the game has the link when the list never shows it', async () => {
        const { result, last } = await play(fakeDeps(), requestFor(PARTNER))
        expect(result).toEqual({ status: 'finished' })
        expect(last).toMatchObject({ phase: 'started', done: 3 })
        expect(last.partner).toBeUndefined()
    })

    it.each([
        ['has left', { readServers: async () => [server(1)] }],
        ['went to another map', { readServers: async () => [playing(1, ALPHA, { map_name: 'CTF-BT-Other' })] }],
        ['must be asked by now', { readSync: async () => MUST_ASK }],
        ['can not be checked', { readSync: async () => { throw new TypeError('Failed to fetch') } }],
        ['can not be checked in time', { readServers: () => new Promise<Server[]>(() => undefined), sleep: async () => undefined }],
    ] as [string, Partial<DailyPlayDeps>][])('plays alone without an error when the partner %s', async (_why, overrides) => {
        const deps = fakeDeps(overrides)
        const { result, last } = await play(deps, requestFor(PARTNER))
        expect(vi.mocked(deps.launch).mock.calls).toStrictEqual([[FREE[0], { syncHold: HOLD }]])
        expect(result).toEqual({ status: 'finished' })
        expect(last).toMatchObject({ phase: 'started', partner: null })
    })

    describe('when the partner leaves while a server of their group is being set up', () => {
        const group = { id: 9, map_name: MAP, member_count: 3 }
        const THEIRS = [server(6, { map_name: MAP, sync_group: group, ping: 5 }), server(7, { map_name: MAP, sync_group: group, ping: 6 })]
        const AT_ALPHAS = [playing(1, ALPHA, { sync_group: group }), ...THEIRS]
        const heldServers = (deps: DailyPlayDeps) => vi.mocked(deps.createHold).mock.calls.map(([target]) => target.serverId)

        it('takes a server outside the group instead, so that you really play alone', async () => {
            const deps = fakeDeps({ readServers: async () => THEIRS })
            const { result, last } = await play(deps, requestFor(PARTNER, [...AT_ALPHAS, ...FREE]))
            expect(heldServers(deps)).toEqual(['srv-6', 'srv-2'])
            expect(vi.mocked(deps.launch).mock.calls).toStrictEqual([[FREE[0], { syncHold: HOLD }]])
            expect(result).toEqual({ status: 'finished' })
            expect(last).toMatchObject({ phase: 'started', done: 3, partner: null })
        })

        it('does so for a server the player picked too', async () => {
            const deps = fakeDeps({ readServers: async () => THEIRS })
            const request = requestFor(PARTNER, [...AT_ALPHAS, ...FREE])
            const { result } = await play(deps, { ...request, specific: request.region.items[1] })
            expect(heldServers(deps)).toEqual(['srv-7', 'srv-2'])
            expect(vi.mocked(deps.launch).mock.calls).toStrictEqual([[FREE[0], { syncHold: HOLD }]])
            expect(result).toEqual({ status: 'finished' })
        })

        it('says so when the region has no server outside the group', async () => {
            const deps = fakeDeps({ readServers: async () => THEIRS })
            const { result } = await play(deps, requestFor(PARTNER, AT_ALPHAS))
            expect(deps.launch).not.toHaveBeenCalled()
            expect(result).toEqual({ status: 'failed', message: FLOW_MESSAGES.noneLeft, failed: new Set(['srv-6']) })
        })
    })

    it('moves on to the next server when one is taken', async () => {
        const deps = fakeDeps()
        vi.mocked(deps.createHold).mockImplementationOnce(taken)
        const { result, changes } = await play(deps, requestFor(null))
        expect(vi.mocked(deps.launch).mock.calls).toStrictEqual([[FREE[1], { syncHold: HOLD }]])
        expect(changes.map(change => change.retry).filter(Boolean)).toEqual(['Trying another server in Germany…'])
        expect(result).toEqual({ status: 'finished' })
    })

    it('gives up after three taken servers with the message, and names the ones that failed', async () => {
        const deps = fakeDeps()
        vi.mocked(deps.createHold).mockImplementation(taken)
        const { result } = await play(deps, requestFor(null))
        expect(deps.createHold).toHaveBeenCalledTimes(3)
        expect(deps.launch).not.toHaveBeenCalled()
        expect(result).toEqual({
            status: 'failed', message: 'That server was just taken. Pick another one.', failed: new Set(['srv-2', 'srv-3', 'srv-4']),
        })
    })

    it('tries a server the player picked only once', async () => {
        const deps = fakeDeps()
        vi.mocked(deps.createHold).mockImplementation(taken)
        const request = requestFor(null)
        const { result } = await play(deps, { ...request, specific: request.region.items[2] })
        expect(vi.mocked(deps.createHold).mock.calls).toEqual([[{ serverId: 'srv-4', mapName: MAP }, expect.any(AbortSignal)]])
        expect(result).toMatchObject({ status: 'failed' })
    })

    it('passes on the message when the game can not start', async () => {
        const { result } = await play(fakeDeps({ launch: async () => ({ status: 'busy' }) }), requestFor(null))
        expect(result).toEqual({ status: 'failed', message: FLOW_MESSAGES.busy, failed: new Set() })
    })

    it.each([
        ['the hold is asked for', 'createHold'],
        ['the server switches', 'readHold'],
        ['the partner is checked', 'readSync'],
    ] as const)('starts nothing when it is cancelled while %s', async (_when, step) => {
        const controller = new AbortController()
        const deps = fakeDeps({ createHold: vi.fn(async () => ({ hold: HOLD, state: 'switching' as const })) })
        const answer = deps[step] as () => Promise<never>
        const cancelling = vi.fn(async () => {
            controller.abort()
            return answer()
        })
        const { result } = await play({ ...deps, [step]: cancelling }, requestFor(PARTNER), controller.signal)
        expect(cancelling).toHaveBeenCalledTimes(1)
        expect(result).toEqual({ status: 'cancelled' })
        expect(deps.launch).not.toHaveBeenCalled()
    })
})
