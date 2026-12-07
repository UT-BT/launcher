import type { StoryContext } from './storyTypes'

export function storyContext(overrides: Partial<StoryContext> = {}): StoryContext {
    return {
        viewer: 'self',
        hasOwnRecap: true,
        today: '2026-12-20',
        newestLiveYear: 2026,
        layout: 'landscape',
        reducedMotion: false,
        web: true,
        ...overrides,
    }
}
