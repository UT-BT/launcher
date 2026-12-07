import type { ViewSource } from '@/app/utils/api'
import { getTelemetryConsent, getVisitorId } from '@/app/utils/telemetry'
import { patchView, startView } from './trackerApi'
import { initialTracker, PROGRESS_BATCH_MS, takePatches, trackerEvent, viewStart, viewStarted, type TrackerEvent } from './trackerView'

export interface TrackerSessionStart {
    source: ViewSource
    slideCount: number
    accessToken: string
}

export interface TrackerSession {
    start: (input: TrackerSessionStart) => void
    record: (event: TrackerEvent) => void
    flush: (keepalive: boolean) => void
    close: () => void
}

const ignore = () => undefined

export function createTrackerSession(year: number, playerId: string): TrackerSession {
    let state = initialTracker()
    let token = ''
    let requested = false
    let leaving = false
    let startTimer: ReturnType<typeof setTimeout> | undefined
    let batchTimer: ReturnType<typeof setTimeout> | undefined

    const flush = (keepalive: boolean) => {
        leaving = leaving || keepalive
        clearTimeout(batchTimer)
        batchTimer = undefined
        const taken = takePatches(state)
        state = taken.state
        if (!taken.viewId) return
        for (const patch of taken.patches) patchView(token, taken.viewId, patch, keepalive).catch(ignore)
    }

    const request = (input: TrackerSessionStart) => {
        requested = true
        const body = viewStart({ signedIn: !!token, consent: getTelemetryConsent(), visitorId: getVisitorId() }, input.source, input.slideCount)
        if (!body) {
            state = viewStarted(state, null)
            return
        }
        startView(token, year, playerId, body)
            .then(view => {
                state = viewStarted(state, view)
                flush(leaving)
            })
            .catch(() => {
                state = viewStarted(state, null)
            })
    }

    return {
        start: input => {
            leaving = false
            if (requested) return
            token = input.accessToken
            clearTimeout(startTimer)
            startTimer = setTimeout(() => {
                startTimer = undefined
                request(input)
            }, 0)
        },
        record: event => {
            const next = trackerEvent(state, event)
            state = next.state
            if (next.flush === 'now') flush(leaving)
            else if (next.flush === 'later' && batchTimer === undefined) batchTimer = setTimeout(() => flush(false), PROGRESS_BATCH_MS)
        },
        flush,
        close: () => {
            clearTimeout(startTimer)
            startTimer = undefined
            flush(true)
        },
    }
}
