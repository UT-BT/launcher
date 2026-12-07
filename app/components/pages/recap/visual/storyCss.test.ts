import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { paletteProperties } from './palettes'

const APP = resolve(__dirname, '../../../..')

function read(path: string): string {
    return readFileSync(path, 'utf8')
}

const storyCss = read(resolve(__dirname, 'story.css'))
const themesCss = read(resolve(APP, 'styles/themes.css'))
const globalsCss = read(resolve(APP, 'styles/globals.css'))
const themeCss = read(resolve(APP, 'styles/theme.css'))
const tailwindTheme = read(resolve(APP, '../node_modules/tailwindcss/theme.css'))

function declarationsIn(body: string): [string, string][] {
    return [...body.matchAll(/(--[\w-]+|[a-z-]+)\s*:\s*([^;{}]+);/g)].map(match => [match[1], match[2].trim()])
}

function declarationsOf(css: string, selector: string): Record<string, string> {
    const blocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(match => match[1].split(';').pop()?.trim() === selector)
    return Object.fromEntries(blocks.flatMap(block => declarationsIn(block[2])))
}

function registrationOf(property: string): Record<string, string> {
    const block = new RegExp(`@property ${property} \\{([^}]*)\\}`).exec(storyCss)
    if (!block) return {}
    return Object.fromEntries([...block[1].matchAll(/([a-z-]+)\s*:\s*([^;]+);/g)].map(match => [match[1], match[2].trim()]))
}

const OVERLAY = '[data-recap-story]'

const CROSSFADED = Object.keys(paletteProperties('classic')).filter(name => name.startsWith('--story-'))

const INK_TOKENS = ['--foreground', '--card-foreground', '--popover-foreground', '--muted-foreground']

describe('story.css', () => {
    it('registers every overlay palette property as an inheriting colour that starts on Classic', () => {
        const classic = paletteProperties('classic')
        for (const property of CROSSFADED) {
            expect(registrationOf(property), property).toEqual({ 'syntax': "'<color>'", 'inherits': 'true', 'initial-value': classic[property as keyof typeof classic] })
        }
    })

    it('crossfades the palette properties on the overlay over 1.4 s', () => {
        const overlay = declarationsOf(storyCss, OVERLAY)
        const transitioned = overlay['transition-property'].split(',').map(name => name.trim())
        expect(transitioned.sort()).toEqual([...CROSSFADED].sort())
        expect(overlay['transition-duration']).toBe('1.4s')
    })

    it('pins every token a theme changes inside the overlay, so the story reads the same in every theme, with text following the slide ink', () => {
        const overlay = declarationsOf(storyCss, OVERLAY)
        const classic = { ...Object.fromEntries(declarationsIn(tailwindTheme)),...declarationsOf(globalsCss, ':root'), ...declarationsOf(themesCss, ':root') }
        const changedByLight = Object.keys(declarationsOf(themesCss, ":root[data-theme='light']"))
        expect(changedByLight.length).toBeGreaterThan(40)
        for (const name of changedByLight) {
            if (INK_TOKENS.includes(name)) expect(overlay[name], name).toContain('var(--story-ink)')
            else expect(overlay[name], name).toBe(classic[name])
        }
    })

    it('re-declares the Tailwind colour aliases of the pinned tokens, which otherwise resolve on the root', () => {
        const overlay = declarationsOf(storyCss, OVERLAY)
        const pinned = new Set(Object.keys(declarationsOf(themesCss, ":root[data-theme='light']")))
        const aliases = Object.entries(declarationsOf(themeCss, '@theme'))
            .filter(([, value]) => [...value.matchAll(/var\((--[\w-]+)\)/g)].some(match => pinned.has(match[1])))
        expect(aliases.length).toBeGreaterThan(20)
        for (const [name, value] of aliases) expect(overlay[name], name).toBe(value)
    })
})
