import { useEffect, useRef, useState } from 'react'
import { SlideView } from '../slides'
import type { StoryContext, StorySlide } from '../storyTypes'
import { SlideFrame } from '../visual/SlideFrame'
import { StoryBackdrop } from '../visual/StoryBackdrop'

export interface StoryPlayerProps {
    slides: StorySlide[]
    ctx: StoryContext
    onClose: () => void
    onSlide: (slide: StorySlide, index: number) => void
    onFinish: () => void
}

const STEP_BUTTON = 'inline-flex h-11 items-center justify-center rounded-full border border-hairline/20 px-5 text-sm font-semibold disabled:opacity-40'

export function StoryPlayer({ slides, ctx, onSlide, onFinish }: StoryPlayerProps) {
    const [index, setIndex] = useState(0)
    const [direction, setDirection] = useState<1 | -1>(1)
    const last = slides.length - 1
    const current = Math.min(index, last)
    const slide = slides[current]
    const reportRef = useRef({ slides, onSlide, onFinish })
    reportRef.current = { slides, onSlide, onFinish }

    useEffect(() => {
        const report = reportRef.current
        report.onSlide(report.slides[current], current)
        if (current === report.slides.length - 1) report.onFinish()
    }, [current])

    const step = (by: 1 | -1) => {
        setDirection(by)
        setIndex(Math.max(0, Math.min(last, current + by)))
    }

    return (
        <div className="relative flex h-full min-h-0 flex-col">
            <StoryBackdrop palette={slide.palette} />
            <div data-story-slide={slide.key} className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] opacity-70">{slide.label}</p>
                <p className="text-balance text-2xl font-bold sm:text-3xl">
                    {slide.lede.map((part, position) => <span key={position}>{part.text}</span>)}
                </p>
                <SlideFrame slide={slide}>
                    <SlideView
                        slide={slide}
                        active
                        direction={direction}
                        reducedMotion={ctx.reducedMotion}
                        layout={ctx.layout}
                        onNext={() => step(1)}
                        ctx={ctx}
                    />
                </SlideFrame>
            </div>
            <div className="relative flex shrink-0 items-center justify-between gap-3 px-4" style={{ paddingBottom: 'max(1rem, var(--safe-area-bottom))' }}>
                <button type="button" onClick={() => step(-1)} disabled={current === 0} className={STEP_BUTTON}>Back</button>
                <span className="text-xs tabular-nums opacity-70">{current + 1} / {slides.length}</span>
                <button type="button" onClick={() => step(1)} disabled={current === last} className={STEP_BUTTON}>Next</button>
            </div>
        </div>
    )
}
