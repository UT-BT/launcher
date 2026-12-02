import { describe, expect, it } from 'vitest'
import {
    HOLD_MS,
    barFills,
    isRunning,
    releaseIntent,
    slideVariants,
    startPlayback,
    stepPlayback,
    type Playback,
    type PlaybackEvent,
} from './playbackView'

const DURATIONS = [null, 10_000, 14_000, null]

function run(events: PlaybackEvent[], durations: (number | null)[] = DURATIONS, from: Playback = startPlayback()): Playback {
    return events.reduce((state, event) => stepPlayback(state, event, durations), from)
}

function at(index: number, patch: Partial<Playback> = {}): Playback {
    return { ...startPlayback(), index, ...patch }
}

describe('stepPlayback', () => {
    it.each<[string, PlaybackEvent[], Partial<Playback>]>([
        ['next moves forward and restarts the clock', [{ type: 'next' }], { index: 1, elapsedMs: 0, direction: 1 }],
        ['back moves backward', [{ type: 'next' }, { type: 'next' }, { type: 'back' }], { index: 1, direction: -1 }],
        ['back on the first slide stays there', [{ type: 'back' }, { type: 'back' }], { index: 0, elapsedMs: 0 }],
        ['next on the summary stays there', [{ type: 'next' }, { type: 'next' }, { type: 'next' }, { type: 'next' }, { type: 'next' }], { index: 3 }],
        ['the end of a timed slide advances', [{ type: 'next' }, { type: 'end' }], { index: 2, elapsedMs: 0, direction: 1 }],
        ['the end on the summary stays there', [{ type: 'next' }, { type: 'next' }, { type: 'next' }, { type: 'end' }], { index: 3 }],
    ])('%s', (_name, events, expected) => {
        expect(run(events)).toMatchObject(expected)
    })

    it('ticks a timed slide forward', () => {
        expect(run([{ type: 'tick', ms: 2_500 }], DURATIONS, at(1))).toMatchObject({ index: 1, elapsedMs: 2_500 })
    })

    it('advances once the slide duration has passed, and only by one slide', () => {
        expect(run([{ type: 'tick', ms: 9_000 }, { type: 'tick', ms: 30_000 }], DURATIONS, at(1))).toMatchObject({ index: 2, elapsedMs: 0, direction: 1 })
    })

    it('plays a whole story through to the summary and stops there', () => {
        const ticks = Array.from({ length: 200 }, () => ({ type: 'tick', ms: 500 }) as const)
        expect(run([{ type: 'next' }, ...ticks], [null, 1_000, 2_000, 3_000, null])).toMatchObject({ index: 4, elapsedMs: 0 })
    })

    it.each([
        ['the intro', 0],
        ['the summary', 3],
    ])('never auto-advances %s, whose duration is null', (_name, index) => {
        const state = at(index)
        expect(run([{ type: 'tick', ms: 60_000 }], DURATIONS, state)).toBe(state)
    })

    it.each<[string, Partial<Playback>]>([
        ['paused', { paused: true }],
        ['held', { held: true }],
        ['hidden', { hidden: true }],
    ])('does not tick while %s', (_name, patch) => {
        const state = at(1, { elapsedMs: 1_000, ...patch })
        expect(run([{ type: 'tick', ms: 60_000 }], DURATIONS, state)).toBe(state)
    })

    it('toggles pause, and keeps it across a move', () => {
        const paused = run([{ type: 'pause' }])
        expect(paused.paused).toBe(true)
        expect(run([{ type: 'next' }], DURATIONS, paused).paused).toBe(true)
        expect(run([{ type: 'pause' }], DURATIONS, paused).paused).toBe(false)
    })

    it('holds and releases without moving', () => {
        const held = run([{ type: 'hold', held: true }], DURATIONS, at(1, { elapsedMs: 3_000 }))
        expect(held).toMatchObject({ index: 1, held: true, elapsedMs: 3_000 })
        expect(run([{ type: 'hold', held: false }], DURATIONS, held)).toMatchObject({ index: 1, held: false, elapsedMs: 3_000 })
    })

    it('a release keeps a pause set by the button', () => {
        expect(run([{ type: 'pause' }, { type: 'hold', held: true }, { type: 'hold', held: false }])).toMatchObject({ paused: true, held: false })
    })

    it('stops while the window is hidden and resumes where it was', () => {
        const hidden = run([{ type: 'tick', ms: 4_000 }, { type: 'visibility', hidden: true }, { type: 'tick', ms: 60_000 }], DURATIONS, at(1))
        expect(hidden).toMatchObject({ index: 1, elapsedMs: 4_000, hidden: true })
        expect(run([{ type: 'visibility', hidden: false }, { type: 'tick', ms: 1_000 }], DURATIONS, hidden)).toMatchObject({ index: 1, elapsedMs: 5_000, hidden: false })
    })

    it('starts hidden when the window opens hidden', () => {
        expect(startPlayback(true).hidden).toBe(true)
    })

    it('clamps to the last slide when the story gets shorter', () => {
        expect(run([{ type: 'tick', ms: 10 }], [10_000, null], at(3))).toMatchObject({ index: 1 })
    })
})

describe('isRunning', () => {
    it.each<[string, Playback, boolean]>([
        ['a timed slide', at(1), true],
        ['the intro', at(0), false],
        ['the summary', at(3), false],
        ['a paused slide', at(1, { paused: true }), false],
        ['a held slide', at(1, { held: true }), false],
        ['a hidden window', at(1, { hidden: true }), false],
    ])('%s: %s', (_name, state, running) => {
        expect(isRunning(state, DURATIONS)).toBe(running)
    })
})

describe('barFills', () => {
    it('fills done slides, the current one by its elapsed time and leaves later ones empty', () => {
        expect(barFills(at(2, { elapsedMs: 3_500 }), DURATIONS, false)).toEqual([1, 1, 0.25, 0])
    })

    it('leaves the intro bar empty and fills the summary bar', () => {
        expect(barFills(at(0), DURATIONS, false)).toEqual([0, 0, 0, 0])
        expect(barFills(at(3), DURATIONS, false)).toEqual([1, 1, 1, 1])
    })

    it('steps in tenths under reduced motion', () => {
        expect(barFills(at(1, { elapsedMs: 3_750 }), DURATIONS, true)).toEqual([1, 0.3, 0, 0])
    })
})

describe('releaseIntent', () => {
    const tap = { dx: 0, dy: 0, x: 0.5, held: false, touch: false }

    it.each<[string, Partial<typeof tap>, ReturnType<typeof releaseIntent>]>([
        ['the left third goes back', { x: 0.2 }, 'back'],
        ['the middle third goes next, as in v3', { x: 0.5 }, 'next'],
        ['the right third goes next', { x: 0.9 }, 'next'],
        ['a release after a hold only resumes', { x: 0.9, held: true }, 'resume'],
        ['a drag is not a tap', { dx: 40, dy: 5 }, 'none'],
        ['a touch swipe down closes', { dy: 120, dx: 10, touch: true }, 'close'],
        ['a slow touch swipe down still closes', { dy: 120, held: true, touch: true }, 'close'],
        ['a mouse drag down does not close', { dy: 120 }, 'none'],
        ['a sideways touch swipe does not close', { dy: 60, dx: 50, touch: true }, 'none'],
        ['a touch swipe up does not close', { dy: -120, touch: true }, 'none'],
    ])('%s', (_name, gesture, intent) => {
        expect(releaseIntent({ ...tap, ...gesture })).toBe(intent)
    })

    it('holds after 250 ms', () => {
        expect(HOLD_MS).toBe(250)
    })
})

describe('slideVariants', () => {
    const animatedKeys = (reducedMotion: boolean, direction: 1 | -1) => {
        const variants = slideVariants(reducedMotion)
        return ['hidden', 'shown', 'gone'].flatMap(name => {
            const variant = variants[name]
            const target = typeof variant === 'function' ? variant(direction, {}, {}) : variant
            return Object.keys(target).filter(key => key !== 'transition' && key !== 'transitionEnd')
        })
    }

    it.each([1, -1] as const)('animates only transform and opacity (direction %s)', direction => {
        expect(new Set(animatedKeys(false, direction))).toEqual(new Set(['opacity', 'y']))
    })

    it('enters from the side the story moves towards', () => {
        const hidden = slideVariants(false).hidden
        const enter = (direction: 1 | -1) => (typeof hidden === 'function' ? hidden(direction, {}, {}) : hidden)
        expect(enter(1)).toMatchObject({ y: 12 })
        expect(enter(-1)).toMatchObject({ y: -12 })
    })

    it.each([1, -1] as const)('fades only under reduced motion (direction %s)', direction => {
        expect(new Set(animatedKeys(true, direction))).toEqual(new Set(['opacity']))
    })

    it('keeps auto-advance under reduced motion', () => {
        expect(isRunning(at(1), DURATIONS)).toBe(true)
        expect(run([{ type: 'tick', ms: 10_000 }], DURATIONS, at(1)).index).toBe(2)
    })
})
