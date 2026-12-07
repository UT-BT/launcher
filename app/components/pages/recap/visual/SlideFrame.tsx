import { createContext, Fragment, useContext, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { useBroadcastFonts } from '@/app/components/broadcast/broadcastFonts'
import type { LedePart, StoryKey, StorySlide } from '../storyTypes'
import { FactTiles } from './FactTiles'
import { RISE_ORDER, rise } from './motion'
import { SectionLabel } from './SectionLabel'
import './story.css'

const InsideFrame = createContext(false)

const CENTRED_SLIDES: ReadonlySet<StoryKey> = new Set(['intro', 'archetype'])

const UNSTAGED_SLIDES: ReadonlySet<StoryKey> = new Set(['intro'])

const FLIP_MAX_SCALE = 2.1

const FLIP_WIDTH_SHARE = 0.88

const FLIP_HEIGHT_SHARE = 0.6

function wordSpans(text: string, first: number): { nodes: ReactNode[]; next: number } {
    let index = first
    const nodes = text.split(/(\s+)/).filter(token => token.length > 0).map((token, position) => {
        if (/^\s+$/.test(token)) return <Fragment key={position}>{token}</Fragment>
        const style = { '--w': index } as CSSProperties
        index += 1
        return <span key={position} className="story-word" style={style}>{token}</span>
    })
    return { nodes, next: index }
}

function useLedeFlip(enabled: boolean) {
    const ref = useRef<HTMLHeadingElement>(null)
    useLayoutEffect(() => {
        const lede = ref.current
        const frame = lede?.offsetParent
        if (!enabled || !lede || !(frame instanceof HTMLElement)) return
        const width = lede.offsetWidth
        const height = lede.offsetHeight
        if (!width || !height) return
        const scale = Math.max(1, Math.min(FLIP_MAX_SCALE, (frame.clientWidth * FLIP_WIDTH_SHARE) / width, (frame.clientHeight * FLIP_HEIGHT_SHARE) / height))
        lede.style.setProperty('--flip-x', `${(frame.clientWidth - width * scale) / 2 - lede.offsetLeft}px`)
        lede.style.setProperty('--flip-y', `${(frame.clientHeight - height * scale) / 2 - lede.offsetTop}px`)
        lede.style.setProperty('--flip-s', String(scale))
        lede.setAttribute('data-flip', '')
    }, [enabled])
    return ref
}

const FIT_TOLERANCE = 0.995

function fitContent(main: HTMLElement, fit: HTMLElement, centred: boolean): void {
    fit.style.transform = ''
    const haveHeight = main.clientHeight
    const haveWidth = main.clientWidth
    const needHeight = Math.max(fit.scrollHeight, fit.offsetHeight)
    const needWidth = Math.max(fit.scrollWidth, fit.offsetWidth)
    if (!haveHeight || !haveWidth || !needHeight || !needWidth) return
    const scale = Math.min(1, haveHeight / needHeight, haveWidth / needWidth)
    if (scale >= FIT_TOLERANCE) return
    const x = centred ? (haveWidth - fit.offsetWidth * scale) / 2 : 0
    const y = Math.max(0, (haveHeight - needHeight * scale) / 2)
    fit.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
}

function useFit(main: RefObject<HTMLDivElement | null>, fit: RefObject<HTMLDivElement | null>, centred: boolean): void {
    useLayoutEffect(() => {
        const mainElement = main.current
        const fitElement = fit.current
        if (!mainElement || !fitElement) return
        const run = () => fitContent(mainElement, fitElement, centred)
        run()
        const observer = new ResizeObserver(run)
        observer.observe(mainElement)
        let cancelled = false
        void document.fonts?.ready.then(() => { if (!cancelled) run() })
        return () => {
            cancelled = true
            observer.disconnect()
        }
    }, [main, fit, centred])
}

function Lede({ parts, staged }: { parts: LedePart[]; staged: boolean }) {
    const ref = useLedeFlip(staged)
    let next = 0
    const children = parts.map((part, position) => {
        const { nodes, next: after } = wordSpans(part.text, next)
        next = after
        return part.mark
            ? <em key={position} className="story-mark" data-mark={part.mark}>{nodes}</em>
            : <Fragment key={position}>{nodes}</Fragment>
    })
    return (
        <h2 ref={ref} className="story-lede" {...(staged ? {} : rise(RISE_ORDER.lede))}>
            {children}
        </h2>
    )
}

export function SlideFrame({ slide, reducedMotion = false, children }: { slide: StorySlide; reducedMotion?: boolean; children?: ReactNode }) {
    const nested = useContext(InsideFrame)
    useBroadcastFonts()
    if (nested) return <>{children}</>
    const staged = !reducedMotion && slide.lede.length > 0 && !UNSTAGED_SLIDES.has(slide.key)
    return <Frame slide={slide} staged={staged}>{children}</Frame>
}

function Frame({ slide, staged, children }: { slide: StorySlide; staged: boolean; children?: ReactNode }) {
    const mainRef = useRef<HTMLDivElement>(null)
    const fitRef = useRef<HTMLDivElement>(null)
    const centred = CENTRED_SLIDES.has(slide.key)
    useFit(mainRef, fitRef, centred)
    return (
        <InsideFrame.Provider value>
            <div
                key={slide.key}
                className="story-frame"
                data-slide-frame={slide.key}
                data-align={centred ? 'center' : undefined}
                data-staged={staged ? '' : undefined}
                data-motion="on"
            >
                <div className="story-head" data-slide-label="" {...rise(RISE_ORDER.label)}>
                    <SectionLabel label={slide.label} />
                </div>
                {slide.lede.length > 0 && <Lede parts={slide.lede} staged={staged} />}
                <div ref={mainRef} className="story-main" data-slide-main="">
                    <div ref={fitRef} className="story-fit">{children}</div>
                </div>
                <FactTiles tiles={slide.tiles} />
                {slide.joke && <p className="story-joke" {...rise(RISE_ORDER.joke)}>{slide.joke}</p>}
            </div>
        </InsideFrame.Provider>
    )
}
