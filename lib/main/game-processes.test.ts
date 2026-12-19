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

describe('the hold option', () => {
    const HOLD = '0123456789abcdef'
    const JOIN = '123456789012345678-4821'

    it('goes between the address and the join option on the launch link', () => {
        expect(launchGameUrl('203.0.113.10', 7777, JOIN, HOLD)).toBe(
            'unreal://203.0.113.10:7777?SyncHold=0123456789abcdef?SyncJoin=123456789012345678-4821',
        )
    })

    it('goes between the class option and the join option on the running-game link', () => {
        expect(runningGameJoinUrl('203.0.113.10', 7777, false, JOIN, HOLD)).toBe(
            'unreal://203.0.113.10:7777?OverrideClass=?SyncHold=0123456789abcdef?SyncJoin=123456789012345678-4821',
        )
    })

    it('stands alone without a join option', () => {
        expect(launchGameUrl('203.0.113.10', 7777, null, HOLD)).toBe('unreal://203.0.113.10:7777?SyncHold=0123456789abcdef')
        expect(runningGameJoinUrl('203.0.113.10', 7777, false, null, HOLD)).toBe(
            'unreal://203.0.113.10:7777?OverrideClass=?SyncHold=0123456789abcdef',
        )
    })

    it.each([
        '',
        '0123456789abcde',
        '0123456789abcdef0',
        '0123456789ABCDEF',
        '0123456789abcdeg',
        '0123456789abcd?x',
        '01234567/203.0.1',
        '0123456789abcdef?OverrideClass=Botpack.CHSpectator',
    ])('refuses %j, so the option cannot add options or change the server', value => {
        expect(() => launchGameUrl('203.0.113.10', 7777, JOIN, value)).toThrow(`Invalid hold option: ${value}`)
        expect(() => runningGameJoinUrl('203.0.113.10', 7777, false, JOIN, value)).toThrow(`Invalid hold option: ${value}`)
    })

    it('still refuses an address that could carry extra options when both options are valid', () => {
        expect(() => launchGameUrl('203.0.113.10?SyncHold=0123456789abcdef', 7777, JOIN, HOLD)).toThrow(
            'Invalid server address: 203.0.113.10?SyncHold=0123456789abcdef',
        )
        expect(() => runningGameJoinUrl('203.0.113.10:7778', 7777, false, JOIN, HOLD)).toThrow(
            'Invalid server address: 203.0.113.10:7778',
        )
    })
})

describe('the follow option', () => {
    const FRIEND = '123456789012345678'

    it('asks the game to view that account on the running-game link, after the spectator class', () => {
        expect(runningGameJoinUrl('203.0.113.10', 7777, true, null, null, FRIEND)).toBe(
            `unreal://203.0.113.10:7777?OverrideClass=Botpack.CHSpectator?UTBTFollow=${FRIEND}`,
        )
    })

    it('asks the game to view that account on the launch link', () => {
        expect(launchGameUrl('203.0.113.10', 7777, null, null, FRIEND)).toBe(`unreal://203.0.113.10:7777?UTBTFollow=${FRIEND}`)
    })

    it('never marks the join as a stream cam', () => {
        expect(runningGameJoinUrl('203.0.113.10', 7777, true, null, null, FRIEND)).not.toContain('UTBTSpectator')
        expect(launchGameUrl('203.0.113.10', 7777, null, null, FRIEND)).not.toContain('UTBTSpectator')
    })

    it('leaves both links as they were without it', () => {
        expect(launchGameUrl('203.0.113.10', 7777, null, null, null)).toBe('unreal://203.0.113.10:7777')
        expect(runningGameJoinUrl('203.0.113.10', 7777, true, null, null, null)).toBe(
            'unreal://203.0.113.10:7777?OverrideClass=Botpack.CHSpectator',
        )
    })

    it.each([
        '',
        'abc',
        '-1',
        '12345678901234567890123456',
        '123?UTBTSpectator=True',
        '123#x',
        '123 ',
        ' 123',
        '123/203.0.113.99:7777',
    ])('refuses %j, so the option cannot add options or change the server', value => {
        expect(() => launchGameUrl('203.0.113.10', 7777, null, null, value)).toThrow(`Invalid follow option: ${value}`)
        expect(() => runningGameJoinUrl('203.0.113.10', 7777, true, null, null, value)).toThrow(`Invalid follow option: ${value}`)
    })
})
