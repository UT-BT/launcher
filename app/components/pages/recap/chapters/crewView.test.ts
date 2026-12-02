import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { crewSlide } from './crewView'

describe('crewSlide', () => {
    it('drops out when the recap has no crew chapter', () => {
        const { crew: _absent, ...chapters } = recapFixture('full').chapters
        expect(crewSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
