import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { openingSlide } from './openingView'

describe('openingSlide', () => {
    it('drops out when the recap has no opening chapter', () => {
        const { opening: _absent, ...chapters } = recapFixture('full').chapters
        expect(openingSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
