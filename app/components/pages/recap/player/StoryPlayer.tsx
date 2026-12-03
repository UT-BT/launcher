import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion, useIsPresent } from 'framer-motion'
import { SlideView } from '../slides'
import type { StoryContext, StorySlide } from '../storyTypes'
import { SlideFrame } from '../visual/SlideFrame'
import { StoryBackdrop } from '../visual/StoryBackdrop'
import { PauseButton } from './PauseButton'
import { barFills, isRunning, slideVariants, startPlayback, stepPlayback, type Direction, type PlaybackEvent } from './playbackView'
import { ProgressBars } from './ProgressBars'
import { useStoryGestures, useStoryKeys, useStoryVisibility } from './useStoryControls'

export interface StoryPlayerProps {
    slides: StorySlide[]
    ctx: StoryContext
    onClose: () => void
    onSlide: (slide: StorySlide, index: number) => void
    onFinish: () => void
}

const CONTROLS_TOP = 'max(0.75rem, var(--safe-area-top))'

const PAUSE_POSITION: CSSProperties = { left: '0.75rem', top: CONTROLS_TOP }

const BARS_POSITION: CSSProperties = { left: '3.75rem', right: '3.75rem', top: CONTROLS_TOP, height: '2.75rem' }

const STAGE_STYLE: CSSProperties = { touchAction: 'none', WebkitTouchCallout: 'none' }

function ledeText(slide: StorySlide): string {
    return slide.lede.map(part => part.text).join('')
}

interface SlideLayerProps {
    slide: StorySlide
    direction: Direction
    ctx: StoryContext
    onNext: () => void
}

function SlideLayer({ slide, direction, ctx, onNext }: SlideLayerProps) {
    const present = useIsPresent()
    return (
        <motion.div
            custom={direction}
            variants={slideVariants(ctx.reducedMotion)}
            initial="hidden"
            animate="shown"
            exit="gone"
            aria-hidden={present ? undefined : true}
            inert={!present}
            data-story-layer={present ? 'current' : 'leaving'}
            className="absolute inset-0 flex min-h-0 flex-col items-center justify-center"
        >
            <SlideFrame slide={slide} reducedMotion={ctx.reducedMotion}>
                <SlideView
                    slide={slide}
                    active={present}
                    direction={direction}
                    reducedMotion={ctx.reducedMotion}
                    layout={ctx.layout}
                    onNext={onNext}
                    ctx={ctx}
                />
            </SlideFrame>
        </motion.div>
    )
}

interface StoryStageProps extends SlideLayerProps {
    index: number
    onEvent: (event: PlaybackEvent) => void
    onClose: () => void
}

const StoryStage = memo(function StoryStage({ slide, index, direction, ctx, onNext, onEvent, onClose }: StoryStageProps) {
    const gestures = useStoryGestures(onEvent, onClose)
    return (
        <div data-story-slide={slide.key} data-story-index={index} className="absolute inset-0 select-none overflow-hidden" style={STAGE_STYLE} {...gestures}>
            <p className="sr-only" aria-live="polite">{`${slide.label}. ${ledeText(slide)}`}</p>
            <AnimatePresence initial={false} custom={direction}>
                <SlideLayer key={slide.key} slide={slide} direction={direction} ctx={ctx} onNext={onNext} />
            </AnimatePresence>
        </div>
    )
})

export function StoryPlayer({ slides, ctx, onClose, onSlide, onFinish }: StoryPlayerProps) {
    const rootRef = useRef<HTMLDivElement>(null)
    const durations = useMemo(() => slides.map(slide => slide.durationMs), [slides])
    const durationsRef = useRef(durations)
    durationsRef.current = durations
    const [playback, setPlayback] = useState(() => startPlayback(typeof document !== 'undefined' && document.hidden))
    const dispatch = useCallback((event: PlaybackEvent) => {
        setPlayback(state => stepPlayback(state, event, durationsRef.current))
    }, [])
    const onNext = useCallback(() => dispatch({ type: 'next' }), [dispatch])
    const onPause = useCallback(() => dispatch({ type: 'pause' }), [dispatch])

    const last = slides.length - 1
    const current = Math.min(playback.index, last)
    const slide = slides[current]
    const running = isRunning(playback, durations)

    useStoryKeys(rootRef, dispatch, onClose)
    useStoryVisibility(dispatch)

    useEffect(() => {
        if (!running) return
        let previous = performance.now()
        let frame = requestAnimationFrame(function step(now) {
            dispatch({ type: 'tick', ms: now - previous })
            previous = now
            frame = requestAnimationFrame(step)
        })
        return () => cancelAnimationFrame(frame)
    }, [running, dispatch])

    const reportRef = useRef({ slides, onSlide, onFinish })
    reportRef.current = { slides, onSlide, onFinish }
    const finishedRef = useRef(false)

    useEffect(() => {
        const report = reportRef.current
        report.onSlide(report.slides[current], current)
        if (current === report.slides.length - 1 && !finishedRef.current) {
            finishedRef.current = true
            report.onFinish()
        }
    }, [current])

    return (
        <div ref={rootRef} data-story-player data-story-paused={playback.paused || undefined} className="relative flex h-full min-h-0 flex-col">
            <StoryBackdrop palette={slide.palette} variant={current} />
            <StoryStage slide={slide} index={current} direction={playback.direction} ctx={ctx} onNext={onNext} onEvent={dispatch} onClose={onClose} />
            <ProgressBars fills={barFills({ ...playback, index: current }, durations, ctx.reducedMotion)} current={current} style={BARS_POSITION} />
            <PauseButton paused={playback.paused} onToggle={onPause} style={PAUSE_POSITION} />
        </div>
    )
}
