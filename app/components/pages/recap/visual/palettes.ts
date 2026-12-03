import type { PaletteKey } from '../storyTypes'

export type StoryPalette = {
    accent: string
    glow: string
    nebula: readonly [string, string, string]
}

export type StoryPaletteProperty = '--story-accent' | '--story-glow' | '--story-nebula-1' | '--story-nebula-2' | '--story-nebula-3'

export const THEME_PALETTES: ReadonlySet<PaletteKey> = new Set(['classic', 'aurum', 'emerald', 'rose', 'amethyst', 'black'])

export const STORY_PALETTES: Readonly<Record<PaletteKey, StoryPalette>> = {
    classic: { accent: 'oklch(0.809 0.105 251.813)', glow: '56 189 248', nebula: ['14, 165, 233', '29, 78, 216', '239, 68, 68'] },
    aurum: { accent: 'oklch(0.879 0.169 91.605)', glow: '251 191 36', nebula: ['251, 191, 36', '245, 158, 11', '217, 119, 6'] },
    emerald: { accent: 'oklch(0.845 0.143 164.978)', glow: '52 211 153', nebula: ['52, 211, 153', '16, 185, 129', '5, 150, 105'] },
    rose: { accent: 'oklch(0.823 0.12 346.018)', glow: '244 114 182', nebula: ['244, 114, 182', '236, 72, 153', '219, 39, 119'] },
    amethyst: { accent: 'oklch(0.811 0.111 293.571)', glow: '167 139 250', nebula: ['167, 139, 250', '139, 92, 246', '124, 58, 237'] },
    black: { accent: 'oklch(0.87 0 0)', glow: '200 200 200', nebula: ['115, 115, 115', '64, 64, 64', '38, 38, 38'] },
    night: { accent: 'rgb(199 210 254)', glow: '199 210 254', nebula: ['129, 140, 248', '79, 70, 229', '30, 27, 75'] },
    gold: { accent: 'rgb(254 240 138)', glow: '254 240 138', nebula: ['250, 204, 21', '202, 138, 4', '146, 64, 14'] },
    red: { accent: 'rgb(254 202 202)', glow: '254 202 202', nebula: ['248, 113, 113', '220, 38, 38', '127, 29, 29'] },
    silver: { accent: 'rgb(226 232 240)', glow: '226 232 240', nebula: ['203, 213, 225', '100, 116, 139', '51, 65, 85'] },
    teal: { accent: 'rgb(153 246 228)', glow: '153 246 228', nebula: ['45, 212, 191', '13, 148, 136', '30, 64, 175'] },
    brand: { accent: 'rgb(186 230 253)', glow: '186 230 253', nebula: ['225, 29, 72', '29, 78, 216', '56, 189, 248'] },
}

export function paletteProperties(key: PaletteKey): Record<StoryPaletteProperty, string> {
    const { accent, glow, nebula } = STORY_PALETTES[key]
    return {
        '--story-accent': accent,
        '--story-glow': `rgb(${glow})`,
        '--story-nebula-1': `rgb(${nebula[0]})`,
        '--story-nebula-2': `rgb(${nebula[1]})`,
        '--story-nebula-3': `rgb(${nebula[2]})`,
    }
}

export function applyPalette(host: HTMLElement, key: PaletteKey): void {
    for (const [name, value] of Object.entries(paletteProperties(key))) host.style.setProperty(name, value)
}
