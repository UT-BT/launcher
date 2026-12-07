import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isSyncedKey } from '@/app/utils/userState'
import { RECAP_BANNER_DISMISSED_KEY, RECAP_POPUP_SEEN_KEY } from './recapSeenKeys'

function fakeStorage(entries: Record<string, string> = {}) {
    const values = new Map(Object.entries(entries))
    return {
        values,
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => { values.set(key, value) },
        removeItem: (key: string) => { values.delete(key) },
    }
}

async function freshModule(local: Record<string, string> = {}) {
    const localStorage = fakeStorage(local)
    vi.stubGlobal('window', { localStorage })
    vi.resetModules()
    return { localStorage, seen: await import('./recapSeen') }
}

beforeEach(() => {
    vi.unstubAllGlobals()
})

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('the recap seen keys', () => {
    it('follow the account between devices', () => {
        expect(isSyncedKey(RECAP_POPUP_SEEN_KEY)).toBe(true)
        expect(isSyncedKey(RECAP_BANNER_DISMISSED_KEY)).toBe(true)
    })

    it('are versioned keys of their own', () => {
        expect(RECAP_POPUP_SEEN_KEY).toBe('utbt:recapPopupSeen:v1')
        expect(RECAP_BANNER_DISMISSED_KEY).toBe('utbt:recapBannerDismissed:v1')
    })
})

describe('the popup seen marker', () => {
    it('has shown nothing on a fresh device', async () => {
        const { seen } = await freshModule()
        expect(seen.hasSeenRecapPopup(2026)).toBe(false)
    })

    it('remembers the year once the popup has opened', async () => {
        const { seen, localStorage } = await freshModule()
        seen.markRecapPopupSeen(2026)
        expect(seen.hasSeenRecapPopup(2026)).toBe(true)
        expect(JSON.parse(localStorage.values.get(RECAP_POPUP_SEEN_KEY)!)).toEqual([2026])
    })

    it('keeps earlier years and writes each year once', async () => {
        const { seen, localStorage } = await freshModule({ [RECAP_POPUP_SEEN_KEY]: JSON.stringify([2025]) })
        seen.markRecapPopupSeen(2026)
        seen.markRecapPopupSeen(2026)
        expect(JSON.parse(localStorage.values.get(RECAP_POPUP_SEEN_KEY)!)).toEqual([2025, 2026])
    })

    it('treats another year as not shown', async () => {
        const { seen } = await freshModule({ [RECAP_POPUP_SEEN_KEY]: JSON.stringify([2026]) })
        expect(seen.hasSeenRecapPopup(2027)).toBe(false)
    })

    it('reads a damaged value as nothing shown', async () => {
        const { seen } = await freshModule({ [RECAP_POPUP_SEEN_KEY]: JSON.stringify({ year: 2026 }) })
        expect(seen.hasSeenRecapPopup(2026)).toBe(false)
    })

    it('ignores entries that are not years', async () => {
        const { seen } = await freshModule({ [RECAP_POPUP_SEEN_KEY]: JSON.stringify(['2026', null]) })
        expect(seen.hasSeenRecapPopup(2026)).toBe(false)
    })
})

describe('the banner dismissal', () => {
    it('shows the banner on a fresh device', async () => {
        const { seen } = await freshModule()
        expect(seen.isRecapBannerDismissed(2026)).toBe(false)
    })

    it('remembers a dismissed year without touching the popup marker', async () => {
        const { seen, localStorage } = await freshModule()
        seen.dismissRecapBanner(2026)
        expect(seen.isRecapBannerDismissed(2026)).toBe(true)
        expect(seen.hasSeenRecapPopup(2026)).toBe(false)
        expect(JSON.parse(localStorage.values.get(RECAP_BANNER_DISMISSED_KEY)!)).toEqual([2026])
    })

    it('tells subscribers when the dismissal changes', async () => {
        const { seen } = await freshModule()
        const listener = vi.fn()
        const unsubscribe = seen.subscribeRecapBanner(listener)
        seen.dismissRecapBanner(2026)
        expect(listener).toHaveBeenCalledTimes(1)
        unsubscribe()
        seen.dismissRecapBanner(2027)
        expect(listener).toHaveBeenCalledTimes(1)
    })

    it('reads a damaged value as not dismissed', async () => {
        const { seen } = await freshModule({ [RECAP_BANNER_DISMISSED_KEY]: '"2026"' })
        expect(seen.isRecapBannerDismissed(2026)).toBe(false)
    })
})
