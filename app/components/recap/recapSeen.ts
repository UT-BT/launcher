import { getSynced, setSynced, subscribeSynced } from '@/app/utils/userState'
import { RECAP_BANNER_DISMISSED_KEY, RECAP_POPUP_SEEN_KEY } from './recapSeenKeys'

function yearsIn(key: string): number[] {
    const value = getSynced<unknown>(key, [])
    return Array.isArray(value) ? value.filter((year): year is number => typeof year === 'number') : []
}

function addYear(key: string, year: number): void {
    const years = yearsIn(key)
    if (!years.includes(year)) setSynced(key, [...years, year])
}

export function hasSeenRecapPopup(year: number): boolean {
    return yearsIn(RECAP_POPUP_SEEN_KEY).includes(year)
}

export function markRecapPopupSeen(year: number): void {
    addYear(RECAP_POPUP_SEEN_KEY, year)
}

export function isRecapBannerDismissed(year: number): boolean {
    return yearsIn(RECAP_BANNER_DISMISSED_KEY).includes(year)
}

export function dismissRecapBanner(year: number): void {
    addYear(RECAP_BANNER_DISMISSED_KEY, year)
}

export function subscribeRecapBanner(callback: () => void): () => void {
    return subscribeSynced(RECAP_BANNER_DISMISSED_KEY, callback)
}
