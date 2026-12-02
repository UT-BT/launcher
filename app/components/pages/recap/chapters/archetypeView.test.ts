import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { archetypeSlide } from './archetypeView'

describe('archetypeSlide', () => {
    it('drops out when the recap has no archetype chapter', () => {
        const { archetype: _absent, ...chapters } = recapFixture('full').chapters
        expect(archetypeSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
