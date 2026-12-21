import { describe, expect, it } from 'vitest'
import type { GameLaunchPort } from '@/app/utils/serverJoin'
import type { Server } from '@/app/utils/server-utils'
import {
    EMPTY_KINDS, JOIN_EMPTY_LINES, emptyChoices, firstKind, freeNowLine, freeServers, joinEmptyServer, pickEmptyServer, specificChoices,
} from './joinEmpty'

function server(n: number, overrides: Partial<Server> = {}): Server {
    return {
        id: `srv-${n}`, ip: `192.0.2.${n}`, hostname: `[UTBT.NET] - BunnyTrack Certified Server #${n} (Germany)`, hostport: 7700 + n,
        map_name: 'CTF-BT-Quiet', player_count: 0, max_players: 1, spectators: 0, time_limit_minutes: 0, remaining_time_seconds: 0,
        goal_team_score: 0, red_team_score: 0, blue_team_score: 0, certified_records: true, ruleset: 'certified', region: 'Germany',
        tournament: false, password_protected: false, sync_ready: false, players: [], sync_group: null, ...overrides,
    }
}

const SERVERS: Server[] = [
    server(1, { ping: 50 }),
    server(2, { ping: 20, player_count: 1 }),
    server(3, { ping: 30, sync_group: { id: 4, map_name: 'CTF-BT-Quiet', member_count: 2 } }),
    server(4, { ping: 40, tournament: true, max_players: 2 }),
    server(5, { ping: 35, password_protected: true }),
    server(6, { ping: 60, ruleset: 'casual', max_players: 12 }),
    server(7, { ping: 25, region: 'Poland' }),
    server(8, { ping: 45, ruleset: 'casual', password_protected: true, max_players: 12 }),
]

const ids = (items: readonly { server: Server }[]) => items.map(item => item.server.id)

describe('which servers Join empty server counts', () => {
    it('takes the free servers the Free table listed: empty, outside a synced group, by ping', () => {
        expect(freeServers(SERVERS).map(s => s.id)).toEqual(['srv-7', 'srv-5', 'srv-4', 'srv-8', 'srv-1', 'srv-6'])
    })

    it('counts certified and casual servers apart, without tournament or password ones', () => {
        const choices = emptyChoices(freeServers(SERVERS))
        expect(ids(choices.certified)).toEqual(['srv-7', 'srv-1'])
        expect(ids(choices.casual)).toEqual(['srv-6'])
    })

    it('starts on Certified, or Casual when no certified server is free', () => {
        expect(EMPTY_KINDS).toEqual(['certified', 'casual'])
        expect(firstKind(emptyChoices(freeServers(SERVERS)))).toBe('certified')
        expect(firstKind(emptyChoices([server(6, { ruleset: 'casual' })]))).toBe('casual')
        expect(firstKind(emptyChoices([]))).toBe('certified')
    })

    it('lists every free server for the specific view, favourites first with their mark, each part by ping', () => {
        const listed = specificChoices(freeServers(SERVERS), new Set(['srv-1', 'srv-6', 'srv-2']))
        expect(ids(listed)).toEqual(['srv-1', 'srv-6', 'srv-7', 'srv-5', 'srv-4', 'srv-8'])
        expect(listed.map(item => item.favorite)).toEqual([true, true, false, false, false, false])
    })
})

describe('the count lines', () => {
    it('reads the count for the web and phones', () => {
        expect(freeNowLine(32)).toBe('32 servers free right now')
        expect(freeNowLine(1)).toBe('1 server free right now')
        expect(freeNowLine(0)).toBe('No servers free right now')
    })

    it('says who the Sync Privacy row is for, in plain words', () => {
        expect(JOIN_EMPTY_LINES.syncPrivacy).toBe('Choose who can join you on this server.')
        for (const line of Object.values(JOIN_EMPTY_LINES)) expect(line).not.toContain(';')
    })
})

describe('the random pick', () => {
    const region = [server(1), server(7), server(9)].map(s => ({ server: s }))

    it('picks a random server of the region with the given source', () => {
        expect(pickEmptyServer(region, () => 0)?.server.id).toBe('srv-1')
        expect(pickEmptyServer(region, () => 0.5)?.server.id).toBe('srv-7')
        expect(pickEmptyServer(region, () => 0.999)?.server.id).toBe('srv-9')
        expect(pickEmptyServer(region, () => 1)?.server.id).toBe('srv-9')
        expect(pickEmptyServer([], () => 0)).toBeNull()
    })
})

function port(running: boolean, fail = false) {
    const calls: string[] = []
    const game: GameLaunchPort = {
        readIniValue: async () => undefined,
        writeIniValue: async (_file, _section, key, value) => { calls.push(`ini ${key}=${value}`) },
        isGameRunning: async () => running,
        launchGame: async (ip, hostport, syncJoin, syncHold) => {
            if (fail) throw new Error('The game is not installed.')
            calls.push(`launch ${ip}:${hostport} ${syncJoin} ${syncHold}`)
        },
        launchGameStandalone: async () => undefined,
        joinRunningGame: async (ip, hostport, asSpectator, syncJoin, syncHold) => {
            calls.push(`switch ${ip}:${hostport} ${asSpectator} ${syncJoin} ${syncHold}`)
        },
    }
    return { game, calls }
}

describe('joining the picked server', () => {
    it('starts the game on the server when it is closed, as a player with no hold or link', async () => {
        const { game, calls } = port(false)
        expect(await joinEmptyServer(game, server(1))).toBeNull()
        expect(calls).toEqual(['ini OverrideClass=', 'launch 192.0.2.1:7701 null null'])
    })

    it('switches the running game to the server', async () => {
        const { game, calls } = port(true)
        expect(await joinEmptyServer(game, server(7))).toBeNull()
        expect(calls).toEqual(['switch 192.0.2.7:7707 false null null'])
    })

    it('joins a password server the same way, so the game asks for the password', async () => {
        const { game, calls } = port(false)
        expect(await joinEmptyServer(game, server(5, { password_protected: true }))).toBeNull()
        expect(calls).toEqual(['ini OverrideClass=', 'launch 192.0.2.5:7705 null null'])
    })

    it('returns the error when the game cannot start', async () => {
        const { game } = port(false, true)
        expect(await joinEmptyServer(game, server(1))).toBe('The game is not installed.')
    })
})

describe('a second Join while one is starting', () => {
    it('says another Join is still starting', async () => {
        let release: () => void = () => undefined
        const slow: GameLaunchPort = {
            ...port(false).game,
            isGameRunning: () => new Promise(resolve => { release = () => resolve(false) }),
        }
        const first = joinEmptyServer(slow, server(1))
        expect(await joinEmptyServer(port(false).game, server(7))).toBe(JOIN_EMPTY_LINES.busy)
        release()
        expect(await first).toBeNull()
    })
})
