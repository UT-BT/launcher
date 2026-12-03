import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SLIDE_PALETTES, type PaletteKey } from '../storyTypes'
import { STORY_PALETTES, THEME_PALETTES, paletteProperties } from './palettes'

const themesCss = readFileSync(resolve(__dirname, '../../../../styles/themes.css'), 'utf8')

function themeTokens(selector: string): Record<string, string> {
    const block = [...themesCss.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(match => match[1].trim() === selector)
    if (!block) throw new Error(`themes.css has no ${selector} block`)
    return Object.fromEntries([...block[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(match => [match[1], match[2].trim()]))
}

function selectorOf(theme: string): string {
    return theme === 'classic' ? ':root' : `:root[data-theme='${theme}']`
}

describe('story palettes', () => {
    it('has one palette for every palette a slide uses', () => {
        const used = new Set(Object.values(SLIDE_PALETTES))
        expect(Object.keys(STORY_PALETTES).sort()).toEqual([...used].sort())
        expect(Object.keys(STORY_PALETTES)).toHaveLength(12)
    })

    it('reuses the launcher theme tokens for classic, aurum, emerald, rose, amethyst and black', () => {
        expect([...THEME_PALETTES].sort()).toEqual(['amethyst', 'aurum', 'black', 'classic', 'emerald', 'rose'])
        for (const key of THEME_PALETTES) {
            const tokens = themeTokens(selectorOf(key))
            const palette = STORY_PALETTES[key]
            expect(palette.accent, key).toBe(tokens['--accent-300'])
            expect(palette.glow, key).toBe(tokens['--accent-glow-rgb'])
            if (key !== 'black') {
                expect(palette.nebula, key).toEqual([tokens['--nebula-1'], tokens['--nebula-2'], tokens['--nebula-3']])
            }
        }
    })

    it('gives black, whose theme has no nebula, grey blobs instead of the inherited Classic swirl', () => {
        expect(themeTokens(selectorOf('black'))['--nebula-1']).toBeUndefined()
        for (const triplet of STORY_PALETTES.black.nebula) {
            const [red, green, blue] = triplet.split(',').map(Number)
            expect(red).toBe(green)
            expect(green).toBe(blue)
        }
    })

    it('carries the design values for the story-only palettes', () => {
        expect(STORY_PALETTES.night).toEqual({ accent: 'rgb(199 210 254)', glow: '199 210 254', nebula: ['129, 140, 248', '79, 70, 229', '30, 27, 75'] })
        expect(STORY_PALETTES.gold).toEqual({ accent: 'rgb(254 240 138)', glow: '254 240 138', nebula: ['250, 204, 21', '202, 138, 4', '146, 64, 14'] })
        expect(STORY_PALETTES.red).toEqual({ accent: 'rgb(254 202 202)', glow: '254 202 202', nebula: ['248, 113, 113', '220, 38, 38', '127, 29, 29'] })
        expect(STORY_PALETTES.silver).toEqual({ accent: 'rgb(226 232 240)', glow: '226 232 240', nebula: ['203, 213, 225', '100, 116, 139', '51, 65, 85'] })
        expect(STORY_PALETTES.teal).toEqual({ accent: 'rgb(153 246 228)', glow: '153 246 228', nebula: ['45, 212, 191', '13, 148, 136', '30, 64, 175'] })
        expect(STORY_PALETTES.brand).toEqual({ accent: 'rgb(186 230 253)', glow: '186 230 253', nebula: ['225, 29, 72', '29, 78, 216', '56, 189, 248'] })
    })

    it('turns a palette into the colour properties the overlay crossfades', () => {
        expect(paletteProperties('classic')).toEqual({
            '--story-accent': 'oklch(0.809 0.105 251.813)',
            '--story-glow': 'rgb(56 189 248)',
            '--story-nebula-1': 'rgb(14, 165, 233)',
            '--story-nebula-2': 'rgb(29, 78, 216)',
            '--story-nebula-3': 'rgb(239, 68, 68)',
        })
        const keys: PaletteKey[] = ['night', 'black']
        for (const key of keys) expect(Object.keys(paletteProperties(key))).toHaveLength(5)
    })
})
