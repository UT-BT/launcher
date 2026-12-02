import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { rivalSlide } from './rivalView'

describe('rivalSlide', () => {
    it('drops out when the recap has no rival chapter', () => {
        const { rival: _absent, ...chapters } = recapFixture('full').chapters
        expect(rivalSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
