import { describe, expect, it } from 'vitest'
import { recapFixture } from '@/app/utils/fixtures/recapFixtures'
import { storyContext } from '../storyContextFixture'
import { clanSlide } from './clanView'

describe('clanSlide', () => {
    it('drops out when the recap has no clan chapter', () => {
        const { clan: _absent, ...chapters } = recapFixture('full').chapters
        expect(clanSlide({ ...recapFixture('full'), chapters }, storyContext())).toBeNull()
    })
})
