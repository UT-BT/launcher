import { describe, expect, it } from 'vitest'
import { hasPlayerGameProcess, launchGameUrl, parseTasklistPids, runningGameJoinUrl } from './game-processes'

const TASKLIST = [
    '"UnrealTournament.exe","4120","Console","1","412,300 K"',
    '"UnrealTournament.exe","5236","Console","1","388,112 K"',
    '',
].join('\r\n')

describe('parseTasklistPids', () => {
    it('reads the PID column of each process row', () => {
        expect(parseTasklistPids(TASKLIST)).toEqual([4120, 5236])
    })

    it('returns nothing when tasklist reports no match', () => {
        expect(parseTasklistPids('INFO: No tasks are running which match the specified criteria.\r\n')).toEqual([])
    })

    it('returns nothing for empty output', () => {
        expect(parseTasklistPids('')).toEqual([])
    })
})

describe('hasPlayerGameProcess', () => {
    it('is false when every running client is a cam', () => {
        expect(hasPlayerGameProcess([4120, 5236], new Set([4120, 5236]))).toBe(false)
    })

    it('is true when a client other than the cams runs', () => {
        expect(hasPlayerGameProcess([4120, 5236, 6000], new Set([4120, 5236]))).toBe(true)
    })

    it('is false when nothing runs', () => {
        expect(hasPlayerGameProcess([], new Set())).toBe(false)
    })
})

describe('runningGameJoinUrl', () => {
    it.each([
        { button: 'Spec', asSpectator: true, url: 'unreal://203.0.113.10:7777?OverrideClass=Botpack.CHSpectator' },
        { button: 'Join', asSpectator: false, url: 'unreal://203.0.113.10:7777?OverrideClass=' },
    ])('sets the class option for $button', ({ asSpectator, url }) => {
        expect(runningGameJoinUrl('203.0.113.10', 7777, asSpectator)).toBe(url)
    })

    it('refuses an address that could carry extra options', () => {
        expect(() => runningGameJoinUrl('203.0.113.10?Class=x', 7777, false)).toThrow(
            'Invalid server address: 203.0.113.10?Class=x',
        )
    })
})

describe('the join option', () => {
    it('follows the class option on the running-game link', () => {
        expect(runningGameJoinUrl('203.0.113.10', 7777, false, '123456789012345678-4821')).toBe(
            'unreal://203.0.113.10:7777?OverrideClass=?SyncJoin=123456789012345678-4821',
        )
    })

    it('follows the address on the launch link', () => {
        expect(launchGameUrl('203.0.113.10', 7777, '123456789012345678-4821')).toBe(
            'unreal://203.0.113.10:7777?SyncJoin=123456789012345678-4821',
        )
    })

    it('leaves both links as they were without it', () => {
        expect(launchGameUrl('203.0.113.10', 7777)).toBe('unreal://203.0.113.10:7777')
        expect(launchGameUrl('203.0.113.10', 7777, null)).toBe('unreal://203.0.113.10:7777')
        expect(runningGameJoinUrl('203.0.113.10', 7777, true, null)).toBe(
            'unreal://203.0.113.10:7777?OverrideClass=Botpack.CHSpectator',
        )
    })

    it.each([
        '',
        '123-',
        '-4821',
        '0-4821',
        '0123-4821',
        '123-1234567890',
        '123456789012345678901-1',
        '123-48?Class=Botpack.CHSpectator',
        '123-48#x',
        '123-48 ',
        '123-48/203.0.113.99:7777',
    ])('refuses %j, so the option cannot add options or change the server', value => {
        expect(() => launchGameUrl('203.0.113.10', 7777, value)).toThrow(`Invalid join option: ${value}`)
        expect(() => runningGameJoinUrl('203.0.113.10', 7777, false, value)).toThrow(`Invalid join option: ${value}`)
    })

    it('still refuses an address that could carry extra options when the option is valid', () => {
        expect(() => launchGameUrl('203.0.113.10?SyncJoin=1-1', 7777, '123-4821')).toThrow(
            'Invalid server address: 203.0.113.10?SyncJoin=1-1',
        )
    })
})
