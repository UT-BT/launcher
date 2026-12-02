import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { mapperSlide } from './mapperView'

describe('mapperSlide', () => {
    it('drops out when the recap has no mapper chapter', () => {
        const { mapper: _absent, ...chapters } = recapFixture('full').chapters
        expect(mapperSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
