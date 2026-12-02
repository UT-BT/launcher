import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { introSlide } from './introView'

describe('introSlide', () => {
    it('shows no gift box outside December', () => {
        expect(introSlide(recapFixture('full'), storyContext({ today: '2027-03-14' }))).toBeNull()
    })
})
