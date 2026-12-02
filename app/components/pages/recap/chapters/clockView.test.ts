import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { clockSlide } from './clockView'

describe('clockSlide', () => {
    it('drops out when the recap has no clock chapter', () => {
        const { clock: _absent, ...chapters } = recapFixture('full').chapters
        expect(clockSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
