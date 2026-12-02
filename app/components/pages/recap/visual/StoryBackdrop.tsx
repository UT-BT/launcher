import type { PaletteKey } from '../storyTypes'

const NAVY = 'hsl(217 35% 3.9%)'

export function StoryBackdrop({ palette }: { palette: PaletteKey }) {
    return <div aria-hidden data-story-palette={palette} className="pointer-events-none absolute inset-0" style={{ background: NAVY }} />
}
