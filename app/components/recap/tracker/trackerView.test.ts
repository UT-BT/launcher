import { describe, expect, it } from 'vitest'
import type { SlideKey } from '@/app/utils/api'
import {
    initialTracker,
    SLIDE_ORDER,
    takePatches,
    trackerEvent,
    viewStart,
    viewStarted,
    type TrackerEvent,
    type TrackerState,
    type TrackerViewer,
} from './trackerView'

const VISITOR = '1b4e28ba-2fa1-41d2-883f-0016d3cca427'

function openTracker(): TrackerState {
    return viewStarted(initialTracker(), { id: 'view-1' })
}

function play(state: TrackerState, events: TrackerEvent[]): TrackerState {
    return events.reduce((current, event) => trackerEvent(current, event).state, state)
}

const progress = (slide: SlideKey): TrackerEvent => ({ kind: 'progress', slide })

describe('viewStart', () => {
    const cases: { name: string; viewer: TrackerViewer; expected: ReturnType<typeof viewStart> }[] = [
        { name: 'signed in, consent unset', viewer: { signedIn: true, consent: null, visitorId: null }, expected: { source: 'self', slide_count: 12 } },
        { name: 'signed in, consent denied', viewer: { signedIn: true, consent: 'denied', visitorId: VISITOR }, expected: { source: 'self', slide_count: 12 } },
        { name: 'signed in, consent granted', viewer: { signedIn: true, consent: 'granted', visitorId: VISITOR }, expected: { source: 'self', slide_count: 12 } },
        { name: 'anonymous, consent granted', viewer: { signedIn: false, consent: 'granted', visitorId: VISITOR }, expected: { source: 'self', slide_count: 12, session: VISITOR } },
        { name: 'anonymous, consent granted without a visitor id', viewer: { signedIn: false, consent: 'granted', visitorId: null }, expected: null },
        { name: 'anonymous, consent denied', viewer: { signedIn: false, consent: 'denied', visitorId: VISITOR }, expected: null },
        { name: 'anonymous, consent unset', viewer: { signedIn: false, consent: null, visitorId: VISITOR }, expected: null },
    ]

    it.each(cases)('$name', ({ viewer, expected }) => {
        expect(viewStart(viewer, 'self', 12)).toEqual(expected)
    })

    it('passes the source through', () => {
        expect(viewStart({ signedIn: true, consent: null, visitorId: null }, 'banner', 9)).toEqual({ source: 'banner', slide_count: 9 })
    })
})

describe('trackerEvent', () => {
    it('batches forward progress and sends the furthest slide once', () => {
        const first = trackerEvent(openTracker(), progress('intro'))
        expect(first.flush).toBe('later')
        const second = trackerEvent(first.state, progress('opening'))
        expect(second.flush).toBe('later')
        expect(takePatches(second.state).patches).toEqual([{ furthest_slide: 'opening' }])
    })

    it('ignores a step back and a repeat', () => {
        const sent = takePatches(play(openTracker(), [progress('intro'), progress('time')])).state
        for (const slide of ['opening', 'time', 'intro'] as const) {
            const step = trackerEvent(sent, progress(slide))
            expect(step.flush).toBe('none')
            expect(takePatches(step.state).patches).toEqual([])
        }
    })

    it('keeps the furthest slide when stepping back before a flush', () => {
        const state = play(openTracker(), [progress('intro'), progress('clock'), progress('time')])
        expect(takePatches(state).patches).toEqual([{ furthest_slide: 'clock' }])
    })

    it('sends finished once, right away', () => {
        const first = trackerEvent(openTracker(), { kind: 'finish' })
        expect(first.flush).toBe('now')
        const taken = takePatches(first.state)
        expect(taken.patches).toEqual([{ finished: true }])
        const again = trackerEvent(taken.state, { kind: 'finish' })
        expect(again.flush).toBe('none')
        expect(takePatches(again.state).patches).toEqual([])
    })

    it('reaching the summary finishes the view with the same write', () => {
        const step = trackerEvent(play(openTracker(), [progress('intro')]), progress('summary'))
        expect(step.flush).toBe('now')
        const taken = takePatches(step.state)
        expect(taken.patches).toEqual([{ furthest_slide: 'summary', finished: true }])
        expect(takePatches(trackerEvent(taken.state, { kind: 'finish' }).state).patches).toEqual([])
    })

    it('sends every download and copy', () => {
        const state = play(openTracker(), [{ kind: 'download' }, { kind: 'download' }, { kind: 'copy' }, progress('maps')])
        expect(trackerEvent(openTracker(), { kind: 'download' }).flush).toBe('now')
        expect(trackerEvent(openTracker(), { kind: 'copy' }).flush).toBe('now')
        expect(takePatches(state).patches).toEqual([
            { furthest_slide: 'maps', card_download: true, link_copy: true },
            { card_download: true },
        ])
    })

    it('counts downloads and copies again after each flush', () => {
        const first = takePatches(play(openTracker(), [{ kind: 'download' }]))
        expect(first.patches).toEqual([{ card_download: true }])
        expect(takePatches(play(first.state, [{ kind: 'download' }])).patches).toEqual([{ card_download: true }])
    })
})

describe('the view id', () => {
    it('holds events until the view starts, then sends them', () => {
        const waiting = play(initialTracker(), [progress('intro'), progress('opening'), { kind: 'copy' }])
        const held = takePatches(waiting)
        expect(held).toEqual({ state: waiting, viewId: null, patches: [] })
        const taken = takePatches(viewStarted(waiting, { id: 'view-7' }))
        expect(taken.viewId).toBe('view-7')
        expect(taken.patches).toEqual([{ furthest_slide: 'opening', link_copy: true }])
    })

    it('a null view turns every later call into a no-op', () => {
        const off = viewStarted(play(initialTracker(), [progress('intro')]), null)
        const events: TrackerEvent[] = [progress('maps'), progress('summary'), { kind: 'finish' }, { kind: 'download' }, { kind: 'copy' }]
        for (const event of events) expect(trackerEvent(off, event)).toEqual({ state: off, flush: 'none' })
        expect(takePatches(play(off, events))).toEqual({ state: off, viewId: null, patches: [] })
    })

    it('sends nothing once the patches are taken', () => {
        const taken = takePatches(play(openTracker(), [progress('intro'), { kind: 'download' }]))
        expect(takePatches(taken.state).patches).toEqual([])
    })
})

describe('SLIDE_ORDER', () => {
    it('lists every slide key once, in story order, ending on the summary', () => {
        expect(new Set(SLIDE_ORDER).size).toBe(16)
        expect(SLIDE_ORDER[0]).toBe('intro')
        expect(SLIDE_ORDER.at(-1)).toBe('summary')
    })
})
