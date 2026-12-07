import type { CSSProperties } from 'react'

const BAR: CSSProperties = { height: 4, background: 'color-mix(in srgb, var(--story-ink) 26%, transparent)' }

const FILL = 'var(--story-ink)'

function barState(index: number, current: number): 'done' | 'current' | 'todo' {
    if (index < current) return 'done'
    return index === current ? 'current' : 'todo'
}

export function ProgressBars({ fills, current, style }: { fills: number[]; current: number; style: CSSProperties }) {
    return (
        <div
            role="progressbar"
            aria-label="Story progress"
            aria-valuemin={1}
            aria-valuemax={fills.length}
            aria-valuenow={current + 1}
            aria-valuetext={`Slide ${current + 1} of ${fills.length}`}
            data-story-bars
            className="pointer-events-none absolute flex items-center gap-1"
            style={style}
        >
            {fills.map((fill, index) => (
                <div key={index} data-story-bar={barState(index, current)} data-fill={Math.round(fill * 100)} className="relative flex-1 overflow-hidden rounded-full" style={BAR}>
                    <div className="absolute inset-0 origin-left rounded-full" style={{ background: FILL, transform: `scaleX(${fill})` }} />
                </div>
            ))}
        </div>
    )
}
