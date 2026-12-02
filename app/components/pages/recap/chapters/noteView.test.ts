import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { noteSlide } from './noteView'

describe('noteSlide', () => {
    it('drops out when the recap has no note chapter', () => {
        const { note: _absent, ...chapters } = recapFixture('full').chapters
        expect(noteSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
