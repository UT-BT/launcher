import type { ReactNode } from 'react'
import type { StorySlide } from '../storyTypes'

export function SlideFrame({ children }: { slide: StorySlide; children?: ReactNode }) {
    return <>{children}</>
}
