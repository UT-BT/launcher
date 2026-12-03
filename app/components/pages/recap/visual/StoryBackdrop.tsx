import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type { PaletteKey } from '../storyTypes'
import { applyPalette } from './palettes'
import './story.css'

const OVERLAY = '[data-recap-story]'

function subscribeToVisibility(onChange: () => void): () => void {
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
}

function useWindowHidden(): boolean {
    return useSyncExternalStore(subscribeToVisibility, () => document.hidden, () => false)
}

export function StoryBackdrop({ palette, variant = 0 }: { palette: PaletteKey; variant?: number }) {
    const ref = useRef<HTMLDivElement>(null)
    const hidden = useWindowHidden()

    useLayoutEffect(() => {
        const backdrop = ref.current
        const host = backdrop?.closest<HTMLElement>(OVERLAY) ?? backdrop?.parentElement
        if (host) applyPalette(host, palette)
    }, [palette])

    return (
        <div ref={ref} aria-hidden className="story-backdrop" data-story-palette={palette} data-variant={variant % 4} data-paused={hidden ? '' : undefined}>
            <div className="story-nebula">
                <span className="story-blob story-blob-1" />
                <span className="story-blob story-blob-2" />
                <span className="story-blob story-blob-3" />
            </div>
            <div className="story-grid" />
            <div className="story-vignette" />
        </div>
    )
}
