import { describe, expect, it } from 'vitest'
import { communityRecapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { communityStory } from './communityStoryView'

describe('communityStory', () => {
    it('ends on the community summary', () => {
        for (const name of ['community-2026', 'community-2022'] as const) {
            const slides = communityStory(communityRecapFixture(name), storyContext({ viewer: 'anonymous', hasOwnRecap: false }))
            expect(slides.at(-1)?.key).toBe('community-summary')
        }
    })
})
