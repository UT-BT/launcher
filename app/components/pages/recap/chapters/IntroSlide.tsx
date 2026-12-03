import { useEffect, useState } from 'react'
import logo from '@/app/assets/logo.webp'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { useDeviceEnvironment } from '@/app/device/useDeviceEnvironment'
import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { rise } from '../visual/motion'
import type { IntroMain } from './introView'
import './introSlide.css'

export const UNWRAP_MS = 3000
export const UNWRAP_REDUCED_MS = 1200

export function IntroSlide({ slide, active, reducedMotion, onNext }: SlideProps<IntroMain>) {
    const [opened, setOpened] = useState(false)
    const touch = useDeviceEnvironment(environment => environment.touch)
    const { year, player } = slide.main

    useEffect(() => {
        if (!opened || !active) return
        const timer = window.setTimeout(onNext, reducedMotion ? UNWRAP_REDUCED_MS : UNWRAP_MS)
        return () => window.clearTimeout(timer)
    }, [opened, active, reducedMotion, onNext])

    return (
        <button
            type="button"
            className="recap-intro"
            data-intro-gift=""
            data-opened={opened ? '' : undefined}
            aria-label={opened ? `Your ${year} on UTBT` : 'Unwrap'}
            onClick={() => (opened ? onNext() : setOpened(true))}
        >
            {opened && <span className="recap-intro-rays" aria-hidden />}
            <span className="recap-intro-stack" aria-hidden={opened || undefined}>
                <img className="recap-intro-logo" src={logo} alt="" draggable={false} {...rise(2)} />
                <span className="recap-intro-gift" {...rise(3)}>
                    <span className="recap-intro-box" />
                    <span className="recap-intro-ribbon-v" />
                    <span className="recap-intro-ribbon-h" />
                    <span className="recap-intro-knot" />
                    <span className="recap-intro-ring" />
                </span>
                <span className="recap-intro-to" {...rise(4)}>
                    <span>For</span>
                    {player
                        ? <PlayerInfo userId={player.id} alias={player.alias} size="sm" interactive={false} />
                        : <b>everyone on UTBT</b>}
                </span>
                <span className="story-micro recap-intro-hint" {...rise(5)}>{touch ? 'Tap to unwrap' : 'Click to unwrap'}</span>
            </span>
            {opened && (
                <span className="recap-intro-year" {...rise(0)}>
                    <DisplayNumber value={String(year)} />
                    <span className="story-section">{player ? 'Your year on UTBT' : 'The year on UTBT'}</span>
                </span>
            )}
        </button>
    )
}
