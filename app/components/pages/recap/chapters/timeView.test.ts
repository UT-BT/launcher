import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { timeSlide } from './timeView'

describe('timeSlide', () => {
    it('drops out when the recap has no time chapter', () => {
        const { time: _absent, ...chapters } = recapFixture('full').chapters
        expect(timeSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
