import { describe, expect, it } from 'vitest'
import { SLIDE_PALETTES, type PaletteKey } from '../storyTypes'
import { STORY_PALETTES, paletteProperties } from './palettes'

function channels(colour: string): number[] {
    if (colour.startsWith('#')) return (colour.slice(1).match(/\w\w/g) ?? []).map(pair => parseInt(pair, 16))
    return colour.split(/[\s,]+/).filter(Boolean).map(Number)
}

function luminance(colour: string): number {
    const [red, green, blue] = channels(colour).map(value => {
        const unit = value / 255
        return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(first: string, second: string): number {
    const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a)
    return (light + 0.05) / (dark + 0.05)
}

const KEYS = Object.keys(STORY_PALETTES) as PaletteKey[]

describe('story palettes', () => {
    it('has one palette for every palette a slide uses', () => {
        const used = new Set(Object.values(SLIDE_PALETTES))
        expect([...KEYS].sort()).toEqual([...used].sort())
        expect(KEYS).toHaveLength(12)
    })

    it('keeps body text readable on both ends of every background and on the big shape behind it', () => {
        for (const key of KEYS) {
            const { base, shapes, ink } = STORY_PALETTES[key]
            expect(contrast(ink, base[0]), `${key} ink on base 1`).toBeGreaterThanOrEqual(4.5)
            expect(contrast(ink, base[1]), `${key} ink on base 2`).toBeGreaterThanOrEqual(4.5)
            expect(contrast(ink, shapes[0]), `${key} ink on shape 1`).toBeGreaterThanOrEqual(4.5)
        }
    })

    it('keeps the accent readable as large text on both ends of every background', () => {
        for (const key of KEYS) {
            const { accent, base } = STORY_PALETTES[key]
            expect(contrast(accent, base[0]), `${key} accent on base 1`).toBeGreaterThanOrEqual(3)
            expect(contrast(accent, base[1]), `${key} accent on base 2`).toBeGreaterThanOrEqual(3)
        }
    })

    it('uses dark ink only on the light palettes', () => {
        const dark = KEYS.filter(key => luminance(STORY_PALETTES[key].ink) < 0.5).sort()
        expect(dark).toEqual(['gold', 'silver'])
    })

    it('turns a palette into the colour properties the overlay crossfades, plus the hairline channel', () => {
        expect(paletteProperties('classic')).toEqual({
            '--story-accent': '#ffd96a',
            '--story-glow': 'rgb(255 217 106)',
            '--story-nebula-1': 'rgb(58, 92, 255)',
            '--story-nebula-2': 'rgb(255, 217, 106)',
            '--story-nebula-3': 'rgb(16, 26, 107)',
            '--story-base-1': '#2742d6',
            '--story-base-2': '#0f1a66',
            '--story-shape-1': '#3354f0',
            '--story-shape-2': '#ffd96a',
            '--story-ink': 'rgb(255 255 255)',
            '--hairline-rgb': '255 255 255',
        })
        for (const key of KEYS) expect(Object.keys(paletteProperties(key))).toHaveLength(11)
    })
})
