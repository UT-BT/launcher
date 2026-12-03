import { createContext, Fragment, useContext, type ReactNode } from 'react'
import { useBroadcastFonts } from '@/app/components/broadcast/broadcastFonts'
import type { LedePart, StoryKey, StorySlide } from '../storyTypes'
import { FactTiles } from './FactTiles'
import { RISE_ORDER, rise } from './motion'
import { SectionLabel } from './SectionLabel'
import './story.css'

const InsideFrame = createContext(false)

const CENTRED_SLIDES: ReadonlySet<StoryKey> = new Set(['intro', 'archetype'])

function Lede({ parts }: { parts: LedePart[] }) {
    return (
        <h2 className="story-lede" {...rise(RISE_ORDER.lede)}>
            {parts.map((part, position) => (part.mark
                ? <em key={position} className="story-mark" data-mark={part.mark}>{part.text}</em>
                : <Fragment key={position}>{part.text}</Fragment>))}
        </h2>
    )
}

export function SlideFrame({ slide, children }: { slide: StorySlide; children?: ReactNode }) {
    const nested = useContext(InsideFrame)
    useBroadcastFonts()
    if (nested) return <>{children}</>
    return (
        <InsideFrame.Provider value>
            <div
                key={slide.key}
                className="story-frame"
                data-slide-frame={slide.key}
                data-align={CENTRED_SLIDES.has(slide.key) ? 'center' : undefined}
                data-motion="on"
            >
                <div className="story-head" data-slide-label="" {...rise(RISE_ORDER.label)}>
                    <SectionLabel label={slide.label} />
                </div>
                {slide.lede.length > 0 && <Lede parts={slide.lede} />}
                <div className="story-main" data-slide-main="">{children}</div>
                <FactTiles tiles={slide.tiles} />
                {slide.joke && <p className="story-joke" {...rise(RISE_ORDER.joke)}>{slide.joke}</p>}
            </div>
        </InsideFrame.Provider>
    )
}
