import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { cupSlide } from './cupView'

describe('cupSlide', () => {
    it('drops out when the recap has no cup chapter', () => {
        const { cup: _absent, ...chapters } = recapFixture('full').chapters
        expect(cupSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
