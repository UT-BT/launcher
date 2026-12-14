import { describe, expect, it } from 'vitest'
import type { SyncMe } from './syncMe'
import { addByName, blockByName, dockCounts, friendRelation, splitFriends } from './friendRelations'

const playingAt = (map: string) => ({ server_id: 'srv', map_name: map, spectator: false })

const DATA: SyncMe = {
    mode: 2,
    max_list: 100,
    friends: [
        { id: '11', name: 'Ann', playing: playingAt('CTF-BT-A') },
        { id: '12', name: 'Bob', playing: { server_id: 'srv', map_name: 'CTF-BT-B', spectator: true } },
        { id: '13', name: 'Cat', playing: null },
        { id: '14', name: 'Dan', playing: playingAt('CTF-BT-C') },
        { id: '15', name: 'Eve', playing: playingAt('CTF-BT-D') },
    ],
    requests: {
        received: [{ id: '21', name: 'Fay' }, { id: '22', name: 'Gus' }],
        sent: [{ id: '31', name: 'Hal' }],
    },
    blocked: [{ id: '41', name: 'Ida' }],
    joinable: [],
}

describe('friendRelation', () => {
    it.each([
        ['11', 'friends'],
        ['21', 'received'],
        ['31', 'sent'],
        ['41', 'blocked'],
        ['99', 'none'],
    ] as const)('reads %s as %s', (id, relation) => {
        expect(friendRelation(DATA, id)).toBe(relation)
    })

    it('reads a block before anything else', () => {
        const both: SyncMe = { ...DATA, blocked: [{ id: '31', name: 'Hal' }] }
        expect(friendRelation(both, '31')).toBe('blocked')
    })
})

describe('add by name', () => {
    it.each([
        ['none', 'Add', true],
        ['received', 'Accept', true],
        ['sent', 'Requested', false],
        ['friends', 'Friends', false],
        ['blocked', 'Blocked', false],
    ] as const)('a %s result reads %s', (relation, label, actionable) => {
        expect(addByName(relation)).toEqual({ label, actionable })
    })
})

describe('block from the search', () => {
    it.each([
        ['none', 'Block', 'block', false],
        ['received', 'Block', 'block', false],
        ['sent', 'Block', 'block', false],
        ['friends', 'Block', 'block', true],
        ['blocked', 'Unblock', 'unblock', false],
    ] as const)('a %s result reads %s', (relation, label, action, confirm) => {
        expect(blockByName(relation)).toEqual({ label, action, confirm })
    })
})

describe('the pill counts', () => {
    it('counts friends playing, all friends and received requests, with up to three playing avatars', () => {
        const counts = dockCounts(DATA)
        expect(counts.playing).toBe(4)
        expect(counts.friends).toBe(5)
        expect(counts.received).toBe(2)
        expect(counts.avatars.map(friend => friend.name)).toEqual(['Ann', 'Bob', 'Dan'])
    })

    it('reads nothing as zero', () => {
        expect(dockCounts(null)).toEqual({ playing: 0, friends: 0, received: 0, avatars: [] })
    })
})

describe('splitFriends', () => {
    it('puts friends on a server under Playing now and the rest under Not playing, in order', () => {
        const { playing, notPlaying } = splitFriends(DATA.friends)
        expect(playing.map(friend => friend.name)).toEqual(['Ann', 'Bob', 'Dan', 'Eve'])
        expect(notPlaying.map(friend => friend.name)).toEqual(['Cat'])
    })
})
