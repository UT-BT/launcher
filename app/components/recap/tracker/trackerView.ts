import type { RecapViewPatch, RecapViewStart, SlideKey, ViewSource } from '@/app/utils/api'

export const PROGRESS_BATCH_MS = 2000

const SLIDE_RANK = {
    intro: 0,
    opening: 1,
    time: 2,
    clock: 3,
    maps: 4,
    runs: 5,
    records: 6,
    nemesis: 7,
    crew: 8,
    rival: 9,
    cup: 10,
    clan: 11,
    mapper: 12,
    archetype: 13,
    note: 14,
    summary: 15,
} as const satisfies { [key in SlideKey]: number }

export const SLIDE_ORDER = (Object.keys(SLIDE_RANK) as SlideKey[]).sort((a, b) => SLIDE_RANK[a] - SLIDE_RANK[b])

export interface TrackerViewer {
    signedIn: boolean
    consent: 'granted' | 'denied' | null
    visitorId: string | null
}

export type TrackerEvent =
    | { kind: 'progress'; slide: SlideKey }
    | { kind: 'finish' }
    | { kind: 'download' }
    | { kind: 'copy' }

export type TrackerFlush = 'now' | 'later' | 'none'

export interface TrackerState {
    view: 'waiting' | 'off' | { id: string }
    furthest: SlideKey | null
    sentFurthest: SlideKey | null
    finished: 'no' | 'pending' | 'sent'
    downloads: number
    copies: number
}

export function viewStart(viewer: TrackerViewer, source: ViewSource, slideCount: number): RecapViewStart | null {
    if (viewer.signedIn) return { source, slide_count: slideCount }
    if (viewer.consent !== 'granted' || !viewer.visitorId) return null
    return { source, slide_count: slideCount, session: viewer.visitorId }
}

export function initialTracker(): TrackerState {
    return { view: 'waiting', furthest: null, sentFurthest: null, finished: 'no', downloads: 0, copies: 0 }
}

export function viewStarted(state: TrackerState, view: { id: string } | null): TrackerState {
    if (state.view !== 'waiting') return state
    return { ...state, view: view ? { id: view.id } : 'off' }
}

function ahead(slide: SlideKey, of: SlideKey | null): boolean {
    return of === null || SLIDE_RANK[slide] > SLIDE_RANK[of]
}

function finishing(state: TrackerState): { state: TrackerState; flush: TrackerFlush } {
    if (state.finished !== 'no') return { state, flush: 'none' }
    return { state: { ...state, finished: 'pending' }, flush: 'now' }
}

export function trackerEvent(state: TrackerState, event: TrackerEvent): { state: TrackerState; flush: TrackerFlush } {
    if (state.view === 'off') return { state, flush: 'none' }
    switch (event.kind) {
        case 'progress': {
            if (!ahead(event.slide, state.furthest)) return { state, flush: 'none' }
            const moved = { ...state, furthest: event.slide }
            if (event.slide === 'summary') return { state: finishing(moved).state, flush: 'now' }
            return { state: moved, flush: 'later' }
        }
        case 'finish':
            return finishing(state)
        case 'download':
            return { state: { ...state, downloads: state.downloads + 1 }, flush: 'now' }
        case 'copy':
            return { state: { ...state, copies: state.copies + 1 }, flush: 'now' }
    }
}

export function takePatches(state: TrackerState): { state: TrackerState; viewId: string | null; patches: RecapViewPatch[] } {
    if (typeof state.view !== 'object') return { state, viewId: null, patches: [] }
    const first: RecapViewPatch = {}
    if (state.furthest !== null && ahead(state.furthest, state.sentFurthest)) first.furthest_slide = state.furthest
    if (state.finished === 'pending') first.finished = true
    const patches: RecapViewPatch[] = []
    for (let index = 0; index < Math.max(1, state.downloads, state.copies); index++) {
        const patch: RecapViewPatch = index === 0 ? first : {}
        if (index < state.downloads) patch.card_download = true
        if (index < state.copies) patch.link_copy = true
        if (Object.keys(patch).length > 0) patches.push(patch)
    }
    return {
        state: {
            ...state,
            sentFurthest: state.furthest,
            finished: state.finished === 'no' ? 'no' : 'sent',
            downloads: 0,
            copies: 0,
        },
        viewId: state.view.id,
        patches,
    }
}
