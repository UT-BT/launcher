import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GameLaunchPort } from '@/app/utils/serverJoin'

const fetchGatewayServers = vi.fn()
let port: GameLaunchPort

vi.mock('@/app/platform', () => ({
    capabilities: { ping: false },
    fetchGatewayServers: () => fetchGatewayServers(),
}))
vi.mock('@/app/hooks/useServerJoin', () => ({ desktopGamePort: () => port }))

const { isGameOpen, spectate, spectateServerById, WATCH_MESSAGES } = await import('./playWithGame')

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
        expect(port.launchGame).toHaveBeenCalledWith('203.0.113.7', 7777, null, null)
    })

    it('hands a running game the spectator link with no hold or join option', async () => {
        port = fakePort(true)
        expect(await spectate(SERVER)).toBeNull()
        expect(port.joinRunningGame).toHaveBeenCalledWith('203.0.113.7', 7777, true, null, null)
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
        expect(port.launchGame).toHaveBeenCalledWith('203.0.113.7', 7777, null, null)
    })

    it('says so when the server is not listed or the list cannot be read', async () => {
        fetchGatewayServers.mockResolvedValue([SERVER])
        expect(await spectateServerById('us-9')).toBe(WATCH_MESSAGES.unlisted)
        fetchGatewayServers.mockRejectedValue(new Error('down'))
        expect(await spectateServerById('eu-1')).toBe(WATCH_MESSAGES.noList)
        expect(port.launchGame).not.toHaveBeenCalled()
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
