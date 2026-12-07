import { useEffect, useId, useState, type CSSProperties } from 'react'
import { PlayerInfo } from '@/app/components/shared/PlayerInfo'
import { useDeviceEnvironment } from '@/app/device/useDeviceEnvironment'
import type { SlideProps } from '../storyTypes'
import { DisplayNumber } from '../visual/DisplayNumber'
import { rise } from '../visual/motion'
import type { IntroMain } from './introView'
import './introSlide.css'

export const UNWRAP_MS = 3000
export const UNWRAP_REDUCED_MS = 1200

const CONFETTI_PIECES = 40

const CONFETTI_COLOURS = ['var(--story-shape-1)', 'var(--story-shape-2)', 'var(--story-accent)', 'var(--story-ink)', '#ff9f1c']

const CONFETTI = Array.from({ length: CONFETTI_PIECES }, (_, index) => {
    const angle = (index * 137.5 * Math.PI) / 180
    const reach = 26 + ((index * 37) % 34)
    return {
        '--dx': `${Math.cos(angle) * reach}vmin`,
        '--dy': `${Math.sin(angle) * reach - 12}vmin`,
        '--r': `${(index * 97) % 360}deg`,
        '--c': CONFETTI_COLOURS[index % CONFETTI_COLOURS.length],
        '--d': `${(index % 6) * 30}ms`,
        '--w': `${index % 3 === 0 ? 9 : 14}px`,
        '--h': `${index % 3 === 0 ? 9 : 7}px`,
    } as CSSProperties
})

const SPARKS = [
    { left: '6%', top: '18%', delay: '0ms' },
    { left: '88%', top: '10%', delay: '420ms' },
    { left: '92%', top: '64%', delay: '860ms' },
    { left: '2%', top: '70%', delay: '1260ms' },
].map(({ left, top, delay }) => ({ left, top, '--d': delay }) as CSSProperties)

function Gift() {
    const id = useId().replace(/[^A-Za-z0-9]/g, '')
    return (
        <svg className="recap-gift" viewBox="0 0 240 250" aria-hidden>
            <defs>
                <linearGradient id={`body-${id}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#ff4d6d" />
                    <stop offset="1" stopColor="#c8102e" />
                </linearGradient>
                <linearGradient id={`lid-${id}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ff6b85" />
                    <stop offset="1" stopColor="#e0122f" />
                </linearGradient>
                <linearGradient id={`ribbon-${id}`} x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0" stopColor="#fff6c7" />
                    <stop offset="0.5" stopColor="#ffffff" />
                    <stop offset="1" stopColor="#ffe14a" />
                </linearGradient>
                <clipPath id={`clip-${id}`}>
                    <rect x="40" y="116" width="160" height="112" rx="16" />
                </clipPath>
            </defs>
            <ellipse className="recap-gift-shadow" cx="120" cy="238" rx="86" ry="9" />
            <g className="recap-gift-body">
                <rect x="40" y="116" width="160" height="112" rx="16" fill={`url(#body-${id})`} />
                <g clipPath={`url(#clip-${id})`}>
                    <rect x="152" y="116" width="48" height="112" fill="#000" opacity="0.14" />
                    <polygon points="40,190 112,116 140,116 40,218" fill="#fff" opacity="0.16" />
                    <rect x="104" y="116" width="32" height="112" fill={`url(#ribbon-${id})`} />
                    <rect x="40" y="154" width="160" height="22" fill={`url(#ribbon-${id})`} opacity="0.92" />
                </g>
            </g>
            <g className="recap-gift-lid">
                <rect x="28" y="88" width="184" height="36" rx="14" fill={`url(#lid-${id})`} />
                <rect x="28" y="112" width="184" height="12" rx="6" fill="#000" opacity="0.12" />
                <rect x="102" y="88" width="36" height="36" fill={`url(#ribbon-${id})`} />
                <path d="M120 86 C 92 44, 54 52, 70 78 C 78 92, 104 90, 120 86 Z" fill={`url(#ribbon-${id})`} />
                <path d="M120 86 C 148 44, 186 52, 170 78 C 162 92, 136 90, 120 86 Z" fill={`url(#ribbon-${id})`} />
                <path d="M120 84 C 104 66, 84 64, 82 74 C 84 82, 104 84, 120 84 Z" fill="#000" opacity="0.12" />
                <path d="M120 84 C 136 66, 156 64, 158 74 C 156 82, 136 84, 120 84 Z" fill="#000" opacity="0.12" />
                <rect x="108" y="74" width="24" height="22" rx="8" fill="#ffe14a" />
            </g>
        </svg>
    )
}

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
            {opened && !reducedMotion && (
                <span className="recap-intro-burst" aria-hidden>
                    <span className="recap-intro-rays" />
                    <span className="recap-intro-confetti">
                        {CONFETTI.map((style, index) => <i key={index} style={style} />)}
                    </span>
                </span>
            )}
            <span className="recap-intro-stack" aria-hidden={opened || undefined}>
                <span className="recap-intro-title" {...rise(1)}>
                    <span>{player ? 'Your' : "UTBT's"}</span> <b>{year}</b><span>, wrapped.</span>
                </span>
                <span className="recap-intro-gift" {...rise(2)}>
                    {SPARKS.map((style, index) => <span key={index} className="recap-intro-spark" style={style} />)}
                    <Gift />
                </span>
                <span className="recap-intro-to" {...rise(3)}>
                    {player
                        ? <><span>For</span><PlayerInfo userId={player.id} alias={player.alias} size="sm" interactive={false} /></>
                        : <b>UTBT Community</b>}
                </span>
                <span className="story-micro recap-intro-hint" {...rise(4)}>{touch ? 'Tap to Unwrap' : 'Click to Unwrap'}</span>
            </span>
            {opened && (
                <span className="recap-intro-year" {...rise(0)}>
                    <DisplayNumber value={String(year)} />
                    <span className="story-section">{player ? 'Your Year on UTBT' : 'The Year on UTBT'}</span>
                </span>
            )}
        </button>
    )
}
