import { createContext, useContext, useEffect, useMemo, useRef } from 'react'
import type { SlideKey, ViewSource } from '@/app/utils/api'
import { createTrackerSession, type TrackerSession } from './trackerSession'
import type { TrackerEvent } from './trackerView'

export interface StoryTrackerInput {
    year: number | null
    playerId: string | null
    source: ViewSource
    slideCount: number
    accessToken?: string
}

export interface StoryTracker {
    progress: (slide: SlideKey) => void
    finish: () => void
    download: () => void
    copy: () => void
}

const IGNORED: StoryTracker = {
    progress: () => undefined,
    finish: () => undefined,
    download: () => undefined,
    copy: () => undefined,
}

export function useStoryTracker({ year, playerId, source, slideCount, accessToken = '' }: StoryTrackerInput): StoryTracker {
    const sessionRef = useRef<{ key: string; session: TrackerSession } | null>(null)
    if (year === null || playerId === null) sessionRef.current = null
    else {
        const wanted = `${year}/${playerId}`
        if (sessionRef.current?.key !== wanted) sessionRef.current = { key: wanted, session: createTrackerSession(year, playerId) }
    }
    const key = sessionRef.current?.key ?? null
    const startRef = useRef({ source, slideCount, accessToken })
    startRef.current = { source, slideCount, accessToken }
    const ready = key !== null && slideCount > 0

    useEffect(() => {
        const session = sessionRef.current?.session
        if (!ready || !session) return
        session.start(startRef.current)
        const onPageHide = () => session.flush(true)
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') session.flush(true)
        }
        window.addEventListener('pagehide', onPageHide)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
            window.removeEventListener('pagehide', onPageHide)
            document.removeEventListener('visibilitychange', onVisibility)
            session.close()
        }
    }, [ready, key])

    return useMemo<StoryTracker>(() => {
        const record = (event: TrackerEvent) => sessionRef.current?.session.record(event)
        return {
            progress: slide => record({ kind: 'progress', slide }),
            finish: () => record({ kind: 'finish' }),
            download: () => record({ kind: 'download' }),
            copy: () => record({ kind: 'copy' }),
        }
    }, [])
}

export const StoryTrackerContext = createContext<StoryTracker>(IGNORED)

export function useActiveStoryTracker(): StoryTracker {
    return useContext(StoryTrackerContext)
}
