import { describe, expect, it, vi } from 'vitest'
import { createPlayWith } from './playWithState'

const TARGET = { id: '42', name: 'Ann', serverId: 'srv-1', mapName: 'CTF-BT-Their' }

describe('the Play with dialog state', () => {
    it('opens on a target, each time as a new request, and closes', () => {
        const store = createPlayWith()
        const listener = vi.fn()
        store.subscribe(listener)
        store.open(TARGET)
        const first = store.getSnapshot()
        expect(first).toMatchObject({ target: TARGET, servers: null, ask: false })
        store.open(TARGET, [])
        expect(store.getSnapshot()?.id).not.toBe(first?.id)
        expect(store.getSnapshot()?.servers).toEqual([])
        store.close()
        expect(store.getSnapshot()).toBeNull()
        store.close()
        expect(listener).toHaveBeenCalledTimes(3)
    })

    it('opens on a target to ask first', () => {
        const store = createPlayWith()
        store.open(TARGET, [], { ask: true })
        expect(store.getSnapshot()).toMatchObject({ target: TARGET, servers: [], ask: true })
    })
})
