import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { recordsSlide } from './recordsView'

describe('recordsSlide', () => {
    it('drops out when the recap has no records chapter', () => {
        const { records: _absent, ...chapters } = recapFixture('full').chapters
        expect(recordsSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
