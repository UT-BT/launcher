import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { UnverifiedMark } from './UnverifiedMark'

describe('UnverifiedMark', () => {
    it.each([
        [1, false, true],
        [1, true, false],
        [2, false, false],
        [14, false, false],
    ])('on place %i with verified %s shows: %s', (place, verified, shown) => {
        expect(renderToStaticMarkup(<UnverifiedMark row={{ place, verified }} />) !== '').toBe(shown)
    })
})
