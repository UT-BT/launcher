import '@vitejs/plugin-react/preamble'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { PaletteKey, StorySlide } from '../app/components/pages/recap/storyTypes'
import { DisplayNumber } from '../app/components/pages/recap/visual/DisplayNumber'
import { rise } from '../app/components/pages/recap/visual/motion'
import { SlideFrame } from '../app/components/pages/recap/visual/SlideFrame'
import { StoryBackdrop } from '../app/components/pages/recap/visual/StoryBackdrop'
import '../app/styles/index.css'

const PALETTE_EVENT = 'story-harness:palette'
const VARIANT_EVENT = 'story-harness:variant'
const QUERY = new URLSearchParams(window.location.search)
const OVERFLOW = QUERY.get('overflow') === '1'

const HARNESS_CSS = `
.harness-chart { display: grid; gap: 10px; padding: clamp(12px, 1.8vh, 20px) clamp(14px, 1.5vw, 22px) clamp(10px, 1.3vh, 14px); }
.harness-chart svg { display: block; width: 100%; height: auto; max-height: 30vh; }
.harness-tall { height: 120vh; border-radius: 16px; background: color-mix(in srgb, var(--story-ink) 10%, transparent); }
.harness-bar { fill: var(--story-accent); transform-box: fill-box; transform-origin: 50% 100%; animation: harness-grow 0.9s ease-out both; }
@keyframes harness-grow { from { transform: scaleY(0); } }
@media (orientation: portrait) { .harness-chart svg { max-height: 19vh; } }
`

const MONTHS = [38, 52, 61, 44, 70, 83, 96, 121, 166, 140, 102, 74]

const SLIDE: StorySlide = {
    key: 'time',
    palette: 'aurum',
    durationMs: 10_000,
    label: 'Time on the run',
    lede: [
        { text: "That's " },
        { text: 'nearly 54 days', mark: 'playtime' },
        { text: ' of BunnyTrack, ' },
        { text: '340 caps', mark: 'caps' },
        { text: ', ' },
        { text: '3 records', mark: 'records' },
        { text: ' and a home on ' },
        { text: 'CTF-BT-TestMeadow', mark: 'accent' },
        { text: '.' },
    ],
    main: undefined as never,
    tiles: [
        { label: 'Longest sitting', value: '9.5 h', tone: 'playtime' },
        { label: 'Home server', value: '812 h', tone: 'playtime' },
        { label: 'Spectating', value: '41 h' },
        { label: 'Second home', value: '233 h', tone: 'playtime' },
    ],
    joke: "September alone: 166 hours. That's a part-time job.",
}

function MonthChart() {
    const peak = Math.max(...MONTHS)
    return (
        <svg viewBox="0 0 600 210" role="img" aria-label="Hours by month">
            {MONTHS.map((hours, month) => {
                const height = 170 * hours / peak
                return <rect key={month} className="harness-bar" x={month * 50 + 9} y={190 - height} width={32} height={height} rx={4} />
            })}
        </svg>
    )
}

function TallMain() {
    return (
        <div className="story-body" data-harness-main="">
            <div className="story-col">
                <DisplayNumber value="1,284" unit="Hours" rise={2} />
                <div className="story-chips" {...rise(3)}>
                    <span className="story-chip">Top 4% of players</span>
                    <span className="story-chip story-wide" data-harness-wide="">2025 612 h</span>
                </div>
            </div>
            <div className="story-card story-edge harness-chart" data-harness-chart="" {...rise(3)}>
                <div className="story-head">
                    <span className="story-micro">Hours by month</span>
                    <span className="story-chip">Sep 166 h</span>
                </div>
                <MonthChart />
            </div>
            {OVERFLOW && <div className="harness-tall" data-harness-tall="" />}
        </div>
    )
}

function Harness({ initial }: { initial: PaletteKey }) {
    const [palette, setPalette] = useState(initial)
    const [variant, setVariant] = useState(0)
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    useEffect(() => {
        const onPalette = (event: Event) => setPalette((event as CustomEvent<PaletteKey>).detail)
        const onVariant = (event: Event) => setVariant((event as CustomEvent<number>).detail)
        window.addEventListener(PALETTE_EVENT, onPalette)
        window.addEventListener(VARIANT_EVENT, onVariant)
        return () => {
            window.removeEventListener(PALETTE_EVENT, onPalette)
            window.removeEventListener(VARIANT_EVENT, onVariant)
        }
    }, [])

    return (
        <div data-recap-story="" style={{ position: 'fixed', inset: 0, overflow: 'hidden', color: 'var(--story-ink)' }}>
            <StoryBackdrop palette={palette} variant={variant} />
            <div style={{ position: 'absolute', inset: 0 }}>
                <SlideFrame slide={{ ...SLIDE, palette }} reducedMotion={reducedMotion}>
                    <TallMain />
                </SlideFrame>
            </div>
        </div>
    )
}

const style = document.createElement('style')
style.textContent = HARNESS_CSS
document.head.append(style)

const initial = (QUERY.get('palette') ?? SLIDE.palette) as PaletteKey
createRoot(document.getElementById('app') as HTMLElement).render(<Harness initial={initial} />)
