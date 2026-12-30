import { createContext, useContext } from 'react'
import type { ViewSource } from '@/app/utils/api'

export interface NavParams {
    mapName?: string
    playerId?: string | number
    capId?: string
    teamCapId?: string
    newsId?: number
    teamId?: string
    eventSlug?: string
    eventTab?: string
    rushTab?: string
    rushPeriod?: string
    dailyTab?: string
    dailyBoard?: string
    dailyMonth?: string
    dailyDay?: string
    matchId?: string
    eventTeamId?: string
    mapsNewOnly?: boolean
    compare?: string
    year?: number
    source?: ViewSource
    community?: boolean
    adminPage?: string
    friendsDock?: boolean
}

export interface NavEntry {
    id: number
    view: string
    params: NavParams
    state: Record<string, unknown>
}

export interface NavigationContextValue {
    entry: NavEntry
    currentView: string
    navigate: (view: string, params?: NavParams) => void
    replaceParams: (params: NavParams) => void
    back: () => void
    forward: () => void
    canBack: boolean
    canForward: boolean
    getEntryState: <T>(key: string, def: T) => T
    setEntryState: (key: string, value: unknown) => void
    registerLeaveGuard: (key: string, prompt: () => string | null) => () => void
}

export const NavigationContext = createContext<NavigationContextValue | null>(null)

export function useNavigation(): NavigationContextValue {
    const ctx = useContext(NavigationContext)
    if (!ctx) throw new Error('useNavigation must be used within a NavigationContext.Provider')
    return ctx
}

export function paramsEqual(a: NavParams, b: NavParams): boolean {
    return a.mapName === b.mapName
        && String(a.playerId ?? '') === String(b.playerId ?? '')
        && a.capId === b.capId
        && a.teamCapId === b.teamCapId
        && a.newsId === b.newsId
        && a.teamId === b.teamId
        && a.eventSlug === b.eventSlug
        && a.eventTab === b.eventTab
        && a.rushTab === b.rushTab
        && a.rushPeriod === b.rushPeriod
        && a.dailyTab === b.dailyTab
        && a.dailyBoard === b.dailyBoard
        && a.dailyMonth === b.dailyMonth
        && a.dailyDay === b.dailyDay
        && a.matchId === b.matchId
        && a.eventTeamId === b.eventTeamId
        && !!a.mapsNewOnly === !!b.mapsNewOnly
        && (a.compare ?? '') === (b.compare ?? '')
        && a.year === b.year
        && a.source === b.source
        && a.adminPage === b.adminPage
        && !!a.friendsDock === !!b.friendsDock
}

export function withReplacedParams(entries: NavEntry[], id: number, params: NavParams): NavEntry[] {
    return entries.map(entry => entry.id === id ? { ...entry, params } : entry)
}
