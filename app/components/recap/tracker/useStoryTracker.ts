import { createContext, useContext } from 'react'
import type { SlideKey, ViewSource } from '@/app/utils/api'

export interface StoryTrackerInput {
    year: number | null
    playerId: string | null
    source: ViewSource
    slideCount: number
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

export function useStoryTracker(_input: StoryTrackerInput): StoryTracker {
    return IGNORED
}

export const StoryTrackerContext = createContext<StoryTracker>(IGNORED)

export function useActiveStoryTracker(): StoryTracker {
    return useContext(StoryTrackerContext)
}
