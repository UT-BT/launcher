import type { CSSProperties } from 'react'
import { Pause, Play } from 'lucide-react'

export function PauseButton({ paused, onToggle, style }: { paused: boolean; onToggle: () => void; style: CSSProperties }) {
    const Icon = paused ? Play : Pause
    return (
        <button
            type="button"
            onClick={onToggle}
            aria-label={paused ? 'Play' : 'Pause'}
            data-story-pause
            className="absolute z-10 grid size-11 place-items-center rounded-full transition-colors hover:bg-hairline/10"
            style={style}
        >
            <Icon className="size-5" aria-hidden />
        </button>
    )
}
