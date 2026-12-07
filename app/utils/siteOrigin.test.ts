import { describe, expect, it } from 'vitest'
import { SITE_ORIGIN, siteOrigin } from './siteOrigin'

describe('siteOrigin', () => {
    it('defaults to the public site when nothing is configured', () => {
        expect(siteOrigin(undefined)).toBe('https://utbt.net')
        expect(siteOrigin('')).toBe('https://utbt.net')
    })

    it('uses the configured origin without its trailing slash', () => {
        expect(siteOrigin('https://preview.example.test/')).toBe('https://preview.example.test')
        expect(siteOrigin('http://127.0.0.1:4173')).toBe('http://127.0.0.1:4173')
    })

    it('is the public site in the test build', () => {
        expect(SITE_ORIGIN).toBe('https://utbt.net')
    })
})
