import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'
import { isTopMostModal } from '@/app/components/ui/modalFocus'
import { HOLD_MS, releaseIntent, type PlaybackEvent } from './playbackView'

const INTERACTIVE = 'button, a[href], input, select, textarea, label, [role="button"], [contenteditable]:not([contenteditable="false"])'

type Dispatch = (event: PlaybackEvent) => void

function isEditable(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
}

function isInteractive(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest(INTERACTIVE) !== null
}

function keyEvent(key: string): PlaybackEvent | 'close' | null {
    if (key === ' ' || key === 'ArrowRight') return { type: 'next' }
    if (key === 'ArrowLeft') return { type: 'back' }
    if (key === 'p' || key === 'P') return { type: 'pause' }
    if (key === 'Escape') return 'close'
    return null
}

function pressesSlideControl(event: KeyboardEvent): boolean {
    return event.key === ' ' && isInteractive(event.target) && event.target instanceof Element && event.target.closest('[data-story-slide]') !== null
}

function ownsKeys(root: HTMLElement | null): boolean {
    if (!root) return false
    const panel = root.closest<HTMLElement>('[role="dialog"]')
    return !panel || isTopMostModal(panel)
}

export function useStoryKeys(rootRef: RefObject<HTMLElement | null>, dispatch: Dispatch, onClose: () => void) {
    const closeRef = useRef(onClose)
    closeRef.current = onClose

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || isEditable(event.target)) return
            const action = keyEvent(event.key)
            if (!action || !ownsKeys(rootRef.current) || pressesSlideControl(event)) return
            event.preventDefault()
            event.stopImmediatePropagation()
            if (event.repeat) return
            if (action === 'close') closeRef.current()
            else dispatch(action)
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => document.removeEventListener('keydown', onKeyDown, true)
    }, [rootRef, dispatch])
}

export function useStoryVisibility(dispatch: Dispatch) {
    useEffect(() => {
        const onChange = () => dispatch({ type: 'visibility', hidden: document.hidden })
        onChange()
        document.addEventListener('visibilitychange', onChange)
        return () => document.removeEventListener('visibilitychange', onChange)
    }, [dispatch])
}

type Press = { pointer: number; x: number; y: number; touch: boolean; held: boolean; timer: number }

export interface StoryGestureHandlers {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void
    onPointerUp: (event: PointerEvent<HTMLElement>) => void
    onPointerCancel: (event: PointerEvent<HTMLElement>) => void
    onContextMenu: (event: { preventDefault: () => void }) => void
}

export function useStoryGestures(dispatch: Dispatch, onClose: () => void): StoryGestureHandlers {
    const press = useRef<Press | null>(null)
    const closeRef = useRef(onClose)
    closeRef.current = onClose

    const release = () => {
        const current = press.current
        if (!current) return null
        window.clearTimeout(current.timer)
        press.current = null
        return current
    }

    useEffect(() => () => {
        if (press.current) window.clearTimeout(press.current.timer)
    }, [])

    return {
        onPointerDown: event => {
            if (!event.isPrimary || event.button > 0 || isInteractive(event.target)) return
            if (release()?.held) dispatch({ type: 'hold', held: false })
            event.currentTarget.setPointerCapture(event.pointerId)
            const started: Press = {
                pointer: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                touch: event.pointerType === 'touch',
                held: false,
                timer: window.setTimeout(() => {
                    started.held = true
                    dispatch({ type: 'hold', held: true })
                }, HOLD_MS),
            }
            press.current = started
        },
        onPointerUp: event => {
            if (press.current?.pointer !== event.pointerId) return
            const started = release()
            if (!started) return
            const bounds = event.currentTarget.getBoundingClientRect()
            const intent = releaseIntent({
                dx: event.clientX - started.x,
                dy: event.clientY - started.y,
                x: bounds.width > 0 ? (event.clientX - bounds.left) / bounds.width : 0.5,
                held: started.held,
                touch: started.touch,
            })
            if (started.held) dispatch({ type: 'hold', held: false })
            if (intent === 'close') closeRef.current()
            else if (intent === 'next' || intent === 'back') dispatch({ type: intent })
        },
        onPointerCancel: event => {
            if (press.current?.pointer !== event.pointerId) return
            const started = release()
            if (started?.held) dispatch({ type: 'hold', held: false })
        },
        onContextMenu: event => event.preventDefault(),
    }
}
