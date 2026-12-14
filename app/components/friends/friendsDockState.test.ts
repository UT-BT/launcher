import { describe, expect, it, vi } from 'vitest'
import { createFriendsDock } from './friendsDockState'

describe('the Friends dock state', () => {
    it('starts closed on the Friends tab', () => {
        expect(createFriendsDock().getSnapshot()).toEqual({ open: false, tab: 'friends' })
    })

    it('opens on a tab, keeps the tab when closed and reopened, and tells its listeners', () => {
        const dock = createFriendsDock()
        const listener = vi.fn()
        dock.subscribe(listener)

        dock.open('blocked')
        expect(dock.getSnapshot()).toEqual({ open: true, tab: 'blocked' })
        dock.close()
        expect(dock.getSnapshot()).toEqual({ open: false, tab: 'blocked' })
        dock.toggle()
        expect(dock.getSnapshot()).toEqual({ open: true, tab: 'blocked' })
        dock.selectTab('requests')
        expect(dock.getSnapshot()).toEqual({ open: true, tab: 'requests' })
        expect(listener).toHaveBeenCalledTimes(4)
    })

    it('does not tell its listeners when nothing changed', () => {
        const dock = createFriendsDock()
        const listener = vi.fn()
        dock.subscribe(listener)
        dock.close()
        dock.selectTab('friends')
        expect(listener).not.toHaveBeenCalled()
    })
})
