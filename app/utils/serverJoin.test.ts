import { describe, expect, it, vi } from 'vitest'
import { joinServer, playStandalone, type GameLaunchPort } from './serverJoin'

const SERVER = { ip: '10.0.0.1', hostport: 7777 }

function fakeGame({ running = false, ini = {} as Record<string, string> } = {}) {
    const values = new Map(Object.entries(ini))
    const port: GameLaunchPort = {
        readIniValue: vi.fn(async (_file: string, _section: string, key: string) => values.get(key)),
        writeIniValue: vi.fn(async (_file: string, _section: string, key: string, value: string) => {
            values.set(key, value)
        }),
        isGameRunning: vi.fn(async () => running),
        launchGame: vi.fn(async () => undefined),
        launchGameStandalone: vi.fn(async () => undefined),
        joinRunningGame: vi.fn(async () => undefined),
    }
    return { port, ini: (key: string) => values.get(key) }
}

describe('joinServer', () => {
    it('Spec sets the spectator override class and launches the server', async () => {
        const game = fakeGame()
        const result = await joinServer(game.port, SERVER, true)
        expect(game.ini('OverrideClass')).toBe('Botpack.CHSpectator')
        expect(game.port.writeIniValue).toHaveBeenCalledWith('User.ini', 'DefaultPlayer', 'OverrideClass', 'Botpack.CHSpectator')
        expect(game.port.launchGame).toHaveBeenCalledWith('10.0.0.1', 7777, null, null, null)
        expect(result).toEqual({ status: 'launched' })
    })

    it('Join as a player clears the override class and a spectator Class', async () => {
        const game = fakeGame({ ini: { OverrideClass: 'Botpack.CHSpectator', Class: 'Botpack.CHSpectator' } })
        await joinServer(game.port, SERVER, false)
        expect(game.ini('OverrideClass')).toBe('')
        expect(game.ini('Class')).toBe('')
        expect(game.port.launchGame).toHaveBeenCalledWith('10.0.0.1', 7777, null, null, null)
    })

    it('Join as a player keeps a non-spectator Class', async () => {
        const game = fakeGame({ ini: { OverrideClass: 'Botpack.CHSpectator', Class: 'Botpack.TMale1' } })
        await joinServer(game.port, SERVER, false)
        expect(game.ini('OverrideClass')).toBe('')
        expect(game.ini('Class')).toBe('Botpack.TMale1')
    })

    it.each([
        ['Join', false],
        ['Spec', true],
    ])('%s with the game running hands the link to it without launching or writing the ini', async (_label, asSpectator) => {
        const game = fakeGame({ running: true, ini: { OverrideClass: '' } })
        const result = await joinServer(game.port, SERVER, asSpectator)
        expect(result).toEqual({ status: 'joined' })
        expect(game.port.joinRunningGame).toHaveBeenCalledWith('10.0.0.1', 7777, asSpectator, null, null, null)
        expect(game.port.launchGame).not.toHaveBeenCalled()
        expect(game.port.writeIniValue).not.toHaveBeenCalled()
    })

    it('a closed game is launched with the join option', async () => {
        const game = fakeGame()
        const result = await joinServer(game.port, SERVER, false, { syncJoin: '123456789012345678-4821' })
        expect(result).toEqual({ status: 'launched' })
        expect(game.port.launchGame).toHaveBeenCalledWith('10.0.0.1', 7777, '123456789012345678-4821', null, null)
        expect(game.port.joinRunningGame).not.toHaveBeenCalled()
    })

    it('a running game gets the join option with the server link', async () => {
        const game = fakeGame({ running: true })
        const result = await joinServer(game.port, SERVER, false, { syncJoin: '123456789012345678-4821' })
        expect(result).toEqual({ status: 'joined' })
        expect(game.port.joinRunningGame).toHaveBeenCalledWith('10.0.0.1', 7777, false, '123456789012345678-4821', null, null)
        expect(game.port.launchGame).not.toHaveBeenCalled()
    })

    it('a closed game is launched with the hold and the join option', async () => {
        const game = fakeGame()
        const result = await joinServer(game.port, SERVER, false, { syncJoin: '123-4821', syncHold: '0123456789abcdef' })
        expect(result).toEqual({ status: 'launched' })
        expect(game.port.launchGame).toHaveBeenCalledWith('10.0.0.1', 7777, '123-4821', '0123456789abcdef', null)
    })

    it('a running game gets the hold and the join option with the server link', async () => {
        const game = fakeGame({ running: true })
        const result = await joinServer(game.port, SERVER, false, { syncJoin: '123-4821', syncHold: '0123456789abcdef' })
        expect(result).toEqual({ status: 'joined' })
        expect(game.port.joinRunningGame).toHaveBeenCalledWith('10.0.0.1', 7777, false, '123-4821', '0123456789abcdef', null)
    })

    it('a second Join while the first is still starting returns busy and launches once', async () => {
        const game = fakeGame()
        const [first, second] = await Promise.all([
            joinServer(game.port, SERVER, false),
            joinServer(game.port, SERVER, true),
        ])
        expect(first).toEqual({ status: 'launched' })
        expect(second).toEqual({ status: 'busy' })
        expect(game.port.launchGame).toHaveBeenCalledTimes(1)
        expect(game.port.joinRunningGame).not.toHaveBeenCalled()
        expect(game.ini('OverrideClass')).toBe('')
    })

    it('a failed launch does not block the next Join', async () => {
        const game = fakeGame()
        vi.mocked(game.port.launchGame).mockRejectedValueOnce(new Error('exe missing'))
        await expect(joinServer(game.port, SERVER, false)).rejects.toThrow('exe missing')
        await expect(joinServer(game.port, SERVER, false)).resolves.toEqual({ status: 'launched' })
    })
})

describe('Watch on a person', () => {
    const FRIEND = '123456789012345678'

    it('launches a closed game as a spectator that views them', async () => {
        const game = fakeGame()
        expect(await joinServer(game.port, SERVER, true, { follow: FRIEND })).toEqual({ status: 'launched' })
        expect(game.ini('OverrideClass')).toBe('Botpack.CHSpectator')
        expect(game.port.launchGame).toHaveBeenCalledWith('10.0.0.1', 7777, null, null, FRIEND)
    })

    it('hands a running game the spectator link that views them', async () => {
        const game = fakeGame({ running: true })
        expect(await joinServer(game.port, SERVER, true, { follow: FRIEND })).toEqual({ status: 'joined' })
        expect(game.port.joinRunningGame).toHaveBeenCalledWith('10.0.0.1', 7777, true, null, null, FRIEND)
        expect(game.port.writeIniValue).not.toHaveBeenCalled()
    })

    it('never asks a game to view anyone when joining as a player', async () => {
        const closed = fakeGame()
        await joinServer(closed.port, SERVER, false, { follow: FRIEND })
        expect(closed.port.launchGame).toHaveBeenCalledWith('10.0.0.1', 7777, null, null, null)
        const running = fakeGame({ running: true })
        await joinServer(running.port, SERVER, false, { follow: FRIEND })
        expect(running.port.joinRunningGame).toHaveBeenCalledWith('10.0.0.1', 7777, false, null, null, null)
    })
})

describe('playStandalone', () => {
    it('after a Spec, Play writes an empty override class before launching', async () => {
        const game = fakeGame()
        await joinServer(game.port, SERVER, true)
        expect(game.ini('OverrideClass')).toBe('Botpack.CHSpectator')

        await playStandalone(game.port)

        expect(game.ini('OverrideClass')).toBe('')
        expect(game.port.writeIniValue).toHaveBeenLastCalledWith('User.ini', 'DefaultPlayer', 'OverrideClass', '')
        expect(game.port.launchGameStandalone).toHaveBeenCalledTimes(1)
    })

    it('clears a spectator Class like Join does', async () => {
        const game = fakeGame({ ini: { Class: 'Botpack.CHSpectator', OverrideClass: 'Botpack.CHSpectator' } })
        await playStandalone(game.port)
        expect(game.ini('Class')).toBe('')
        expect(game.ini('OverrideClass')).toBe('')
    })
})
