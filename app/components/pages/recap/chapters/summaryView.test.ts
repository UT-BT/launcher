import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { summarySlide } from './summaryView'

describe('summarySlide', () => {
    it('is there even when every chapter dropped out', () => {
        const slide = summarySlide({ ...recapFixture('short'), chapters: {} }, storyContext())
        expect(slide.key).toBe('summary')
        expect(slide.durationMs).toBeNull()
        expect(slide.palette).toBe('brand')
    })
})
