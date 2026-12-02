import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { runsSlide } from './runsView'

describe('runsSlide', () => {
    it('drops out when the recap has no runs chapter', () => {
        const { runs: _absent, ...chapters } = recapFixture('full').chapters
        expect(runsSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
