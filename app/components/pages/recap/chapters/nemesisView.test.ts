import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { nemesisSlide } from './nemesisView'

describe('nemesisSlide', () => {
    it('drops out when the recap has no nemesis chapter', () => {
        const { nemesis: _absent, ...chapters } = recapFixture('full').chapters
        expect(nemesisSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
