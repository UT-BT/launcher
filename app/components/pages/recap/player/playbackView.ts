import type { Variants } from 'framer-motion'
import { EASE_OUT, SCENE_VARIANTS } from '@/app/components/broadcast/broadcastMotion'

export const HOLD_MS = 250

export const TAP_SLOP_PX = 10

export const SWIPE_CLOSE_PX = 48

const BACK_ZONE = 1 / 3

const REDUCED_STEPS = 10

const FADE_S = 0.25

export type Direction = 1 | -1

export type Playback = {
    index: number
    elapsedMs: number
    direction: Direction
    paused: boolean
    held: boolean
    hidden: boolean
}

export type PlaybackEvent =
    | { type: 'tick'; ms: number }
    | { type: 'next' }
    | { type: 'back' }
    | { type: 'end' }
    | { type: 'hold'; held: boolean }
    | { type: 'pause' }
    | { type: 'visibility'; hidden: boolean }

export type Durations = readonly (number | null)[]

export function startPlayback(hidden = false): Playback {
    return { index: 0, elapsedMs: 0, direction: 1, paused: false, held: false, hidden }
}

function lastIndex(durations: Durations): number {
    return Math.max(0, durations.length - 1)
}

function moveTo(state: Playback, index: number, direction: Direction): Playback {
    return { ...state, index, elapsedMs: 0, direction }
}

function forward(state: Playback, durations: Durations): Playback {
    if (state.index >= lastIndex(durations)) return state
    return moveTo(state, state.index + 1, 1)
}

export function isRunning(state: Playback, durations: Durations): boolean {
    return !state.paused && !state.held && !state.hidden && (durations[state.index] ?? null) !== null
}

function tick(state: Playback, ms: number, durations: Durations): Playback {
    const duration = durations[state.index] ?? null
    if (duration === null || !isRunning(state, durations)) return state
    const elapsedMs = state.elapsedMs + Math.max(0, ms)
    if (elapsedMs < duration) return { ...state, elapsedMs }
    return forward({ ...state, elapsedMs: Math.min(elapsedMs, duration) }, durations)
}

export function stepPlayback(from: Playback, event: PlaybackEvent, durations: Durations): Playback {
    const state = from.index > lastIndex(durations) ? moveTo(from, lastIndex(durations), from.direction) : from
    switch (event.type) {
        case 'tick': return tick(state, event.ms, durations)
        case 'next':
        case 'end': return forward(state, durations)
        case 'back': return moveTo(state, Math.max(0, state.index - 1), -1)
        case 'hold': return state.held === event.held ? state : { ...state, held: event.held }
        case 'pause': return { ...state, paused: !state.paused }
        case 'visibility': return state.hidden === event.hidden ? state : { ...state, hidden: event.hidden }
    }
}

export function barFills(state: Playback, durations: Durations, reducedMotion: boolean): number[] {
    const last = lastIndex(durations)
    return durations.map((duration, index) => {
        if (index < state.index) return 1
        if (index > state.index) return 0
        if (duration === null) return index === last ? 1 : 0
        const fill = Math.min(1, state.elapsedMs / duration)
        return reducedMotion ? Math.floor(fill * REDUCED_STEPS) / REDUCED_STEPS : fill
    })
}

export type ReleaseGesture = {
    dx: number
    dy: number
    x: number
    held: boolean
    touch: boolean
}

export type ReleaseIntent = 'back' | 'next' | 'resume' | 'close' | 'none'

export function releaseIntent({ dx, dy, x, held, touch }: ReleaseGesture): ReleaseIntent {
    if (touch && dy >= SWIPE_CLOSE_PX && dy >= 2 * Math.abs(dx)) return 'close'
    if (held) return 'resume'
    if (Math.abs(dx) > TAP_SLOP_PX || Math.abs(dy) > TAP_SLOP_PX) return 'none'
    return x < BACK_ZONE ? 'back' : 'next'
}

const FADE_VARIANTS: Variants = {
    hidden: { opacity: 0 },
    shown: { opacity: 1, transition: { duration: FADE_S, ease: EASE_OUT } },
    gone: { opacity: 0, transition: { duration: FADE_S, ease: EASE_OUT } },
}

export function slideVariants(reducedMotion: boolean): Variants {
    return reducedMotion ? FADE_VARIANTS : SCENE_VARIANTS
}
