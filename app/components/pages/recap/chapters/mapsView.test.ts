import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { mapsSlide } from './mapsView'

describe('mapsSlide', () => {
    it('drops out when the recap has no maps chapter', () => {
        const { maps: _absent, ...chapters } = recapFixture('full').chapters
        expect(mapsSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
