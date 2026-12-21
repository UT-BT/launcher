import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Server } from '@/app/utils/server-utils'
import type { GameLaunchPort } from '@/app/utils/serverJoin'
import type { SyncFriend } from '@/app/utils/syncMe'

const fetchGatewayServers = vi.fn()
let port: GameLaunchPort

vi.mock('@/app/platform', () => ({
    capabilities: { ping: false },
    fetchGatewayServers: () => fetchGatewayServers(),
}))
vi.mock('@/app/hooks/useServerJoin', () => ({ desktopGamePort: () => port }))

const { isGameOpen, launchPlayer, spectate, spectateServerById, watchFriend, WATCH_MESSAGES } = await import('./playWithGame')
const { runPlayTogether } = await import('@/app/utils/playTogetherFlow')

const SERVER = { id: 'eu-1', ip: '203.0.113.7', hostport: 7777 }

function fakePort(running: boolean): GameLaunchPort {
    return {
        readIniValue: vi.fn(async () => undefined),
        writeIniValue: vi.fn(async () => undefined),
        isGameRunning: vi.fn(async () => running),
        launchGame: vi.fn(async () => undefined),
        launchGameStandalone: vi.fn(async () => undefined),
        joinRunningGame: vi.fn(async () => undefined),
    }
}

describe('Watch', () => {
    beforeEach(() => {
        port = fakePort(false)
        fetchGatewayServers.mockReset()
    })

    it('launches their server as a spectator with no hold or join option', async () => {
        expect(await spectate(SERVER)).toBeNull()
        expect(port.writeIniValue).toHaveBeenCalledWith('User.ini', 'DefaultPlayer', 'OverrideClass', 'Botpack.CHSpectator')
        expect(port.launchGame).toHaveBeenCalledWith('203.0.113.7', 7777, null, null, null)
    })

    it('hands a running game the spectator link with no hold or join option', async () => {
        port = fakePort(true)
        expect(await spectate(SERVER)).toBeNull()
        expect(port.joinRunningGame).toHaveBeenCalledWith('203.0.113.7', 7777, true, null, null, null)
        expect(port.launchGame).not.toHaveBeenCalled()
    })

    it('says why when the game cannot start', async () => {
        port.launchGame = vi.fn(async () => {
            throw new Error('Game not installed')
        })
        expect(await spectate(SERVER)).toBe('Game not installed')
    })

    it('finds the server by id in a fresh list and watches it', async () => {
        fetchGatewayServers.mockResolvedValue([{ ...SERVER, id: 'eu-2', ip: '203.0.113.8' }, SERVER])
        expect(await spectateServerById('eu-1')).toBeNull()
        expect(port.launchGame).toHaveBeenCalledWith('203.0.113.7', 7777, null, null, null)
    })

    it('says so when the server is not listed or the list cannot be read', async () => {
        fetchGatewayServers.mockResolvedValue([SERVER])
        expect(await spectateServerById('us-9')).toBe(WATCH_MESSAGES.unlisted)
        fetchGatewayServers.mockRejectedValue(new Error('down'))
        expect(await spectateServerById('eu-1')).toBe(WATCH_MESSAGES.noList)
        expect(port.launchGame).not.toHaveBeenCalled()
    })
})

describe('Watch on a friend', () => {
    const playing = { server_id: 'eu-1', map_name: 'CTF-BT-Their', spectator: false }
    const friend: SyncFriend = { id: '900000000000000001', name: 'Ann', playing, online: true }
    const listed = { ...SERVER, players: [{ id: friend.id, name: 'Ann', ping: 40, time: 0, team: 0, deaths: 0, is_spectator: false }] }

    beforeEach(() => {
        port = fakePort(false)
        fetchGatewayServers.mockReset()
    })

    it('asks the game to view the account the server lists them under', async () => {
        fetchGatewayServers.mockResolvedValue([listed])
        expect(await watchFriend(friend)).toBeNull()
        const follow = vi.mocked(port.launchGame).mock.calls[0][4]
        expect(follow).toBe(friend.id)
        expect(listed.players.some(player => player.id === follow)).toBe(true)
        expect(port.writeIniValue).toHaveBeenCalledWith('User.ini', 'DefaultPlayer', 'OverrideClass', 'Botpack.CHSpectator')
    })

    it('says so when they are not on a server', async () => {
        expect(await watchFriend({ ...friend, playing: null })).toBe(WATCH_MESSAGES.unlisted)
        expect(fetchGatewayServers).not.toHaveBeenCalled()
        expect(port.launchGame).not.toHaveBeenCalled()
    })

    it('hands a running game the spectator link that views them', async () => {
        port = fakePort(true)
        expect(await spectate(SERVER, friend.id)).toBeNull()
        expect(port.joinRunningGame).toHaveBeenCalledWith('203.0.113.7', 7777, true, null, null, friend.id)
    })
})

describe('whether the game is open', () => {
    it('follows the running game, and reads a failed check as closed', async () => {
        port = fakePort(true)
        expect(await isGameOpen()).toBe(true)
        port = fakePort(false)
        expect(await isGameOpen()).toBe(false)
        port = { ...fakePort(false), isGameRunning: vi.fn(async () => { throw new Error('no game') }) }
        expect(await isGameOpen()).toBe(false)
    })
})

describe('Play together lands you in the game', () => {
    const HOLD = '0123456789abcdef'
    const target = { id: '900000000000000001', name: 'Ann', serverId: 'eu-9', mapName: 'CTF-BT-Their' }

    const playTogether = () => runPlayTogether({
        createHold: async () => ({ hold: HOLD, state: 'ready' }),
        readHold: async () => ({ state: 'ready', reason: null }),
        launch: launchPlayer,
        sleep: async () => undefined,
        now: () => 0,
        nonce: () => 4821,
    }, { server: { ...SERVER, map_name: 'CTF-BT-Their' } as Server, target }, () => undefined, new AbortController().signal)

    it('starts the closed game on the server as a player, with the hold and the link request', async () => {
        port = fakePort(false)
        expect(await playTogether()).toEqual({ status: 'started' })
        expect(port.launchGame).toHaveBeenCalledWith('203.0.113.7', 7777, '900000000000000001-4821', HOLD, null)
        expect(port.writeIniValue).toHaveBeenCalledWith('User.ini', 'DefaultPlayer', 'OverrideClass', '')
        expect(port.joinRunningGame).not.toHaveBeenCalled()
    })

    it('switches the open game to the server as a player, with the same hold and link request, and never closes it', async () => {
        port = fakePort(true)
        expect(await playTogether()).toEqual({ status: 'started' })
        expect(port.joinRunningGame).toHaveBeenCalledWith('203.0.113.7', 7777, false, '900000000000000001-4821', HOLD, null)
        expect(port.launchGame).not.toHaveBeenCalled()
        expect(port.launchGameStandalone).not.toHaveBeenCalled()
        expect(port.writeIniValue).not.toHaveBeenCalled()
    })
})
