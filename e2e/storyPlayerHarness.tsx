import '@vitejs/plugin-react/preamble'
import { createRoot } from 'react-dom/client'
import { StoryPlayer } from '../app/components/pages/recap/player/StoryPlayer'
import { SLIDE_COMPONENTS } from '../app/components/pages/recap/slides'
import { storyContext } from '../app/components/pages/recap/storyContextFixture'
import { SLIDE_PALETTES, type SlideProps, type StoryKey, type StorySlide } from '../app/components/pages/recap/storyTypes'
import '../app/styles/index.css'

const HARNESS_SLIDES: { key: StoryKey; durationMs: number | null }[] = [
    { key: 'intro', durationMs: null },
    { key: 'opening', durationMs: 4_000 },
    { key: 'time', durationMs: 6_000 },
    { key: 'clock', durationMs: 4_000 },
    { key: 'summary', durationMs: null },
]

export interface StoryHarnessLog {
    shown: string[]
    finished: number
    closed: number
    actions: number
}

declare global {
    interface Window {
        storyHarness: StoryHarnessLog
    }
}

const log: StoryHarnessLog = { shown: [], finished: 0, closed: 0, actions: 0 }
window.storyHarness = log

function HarnessSlide({ slide, onNext }: SlideProps<unknown>) {
    return (
        <div data-harness-slide={slide.key}>
            <p>{slide.label}</p>
            {slide.key === 'intro' && <button type="button" onClick={onNext}>Unwrap</button>}
            {slide.key === 'summary' && <button type="button" onClick={() => { log.actions += 1 }}>Harness action</button>}
        </div>
    )
}

for (const { key } of HARNESS_SLIDES) Object.assign(SLIDE_COMPONENTS, { [key]: HarnessSlide })

const params = new URLSearchParams(window.location.search)
const ctx = storyContext({
    reducedMotion: params.get('reduced') === '1',
    layout: params.get('layout') === 'portrait' ? 'portrait' : 'landscape',
})

const slides = HARNESS_SLIDES.map(({ key, durationMs }): StorySlide => ({
    key,
    palette: SLIDE_PALETTES[key],
    durationMs,
    label: `Harness ${key}`,
    lede: [{ text: `The ${key} slide` }],
    main: { alias: 'HarnessPlayer', year: 2026 },
    tiles: [],
    joke: null,
}))

createRoot(document.getElementById('app') as HTMLElement).render(
    <div data-modal-backdrop data-recap-story className="fixed inset-0 z-50 flex flex-col overflow-hidden" style={{ color: 'hsl(210 40% 96%)' }}>
        <div role="dialog" aria-modal="true" aria-label="Story harness" tabIndex={-1} className="relative flex min-h-0 flex-1 flex-col outline-none">
            <StoryPlayer
                slides={slides}
                ctx={ctx}
                onClose={() => { log.closed += 1 }}
                onSlide={slide => { log.shown.push(slide.key) }}
                onFinish={() => { log.finished += 1 }}
            />
        </div>
    </div>,
)
