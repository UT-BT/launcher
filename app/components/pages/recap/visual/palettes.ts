import type { PaletteKey } from '../storyTypes'

export type StoryPalette = {
    accent: string
    glow: string
    nebula: readonly [string, string, string]
    base: readonly [string, string]
    shapes: readonly [string, string]
    ink: string
}

export type StoryPaletteProperty = '--story-accent' | '--story-glow' | '--story-nebula-1' | '--story-nebula-2' | '--story-nebula-3'
    | '--story-base-1' | '--story-base-2' | '--story-shape-1' | '--story-shape-2' | '--story-ink' | '--hairline-rgb'

export const STORY_PALETTES: Readonly<Record<PaletteKey, StoryPalette>> = {
    classic: { accent: '#ffd96a', glow: '255 217 106', nebula: ['58, 92, 255', '255, 217, 106', '16, 26, 107'], base: ['#2742d6', '#0f1a66'], shapes: ['#3354f0', '#ffd96a'], ink: '255 255 255' },
    aurum: { accent: '#ffe3a1', glow: '255 227 161', nebula: ['245, 158, 71', '255, 227, 161', '154, 52, 18'], base: ['#bf4e15', '#93300f'], shapes: ['#b04413', '#ffe3a1'], ink: '255 248 240' },
    night: { accent: '#ffb6e3', glow: '255 182 227', nebula: ['61, 42, 158', '255, 182, 227', '18, 11, 61'], base: ['#2d1d82', '#110a3b'], shapes: ['#3d2a9e', '#ffb6e3'], ink: '246 242 255' },
    emerald: { accent: '#d9f99d', glow: '217 249 157', nebula: ['25, 179, 107', '217, 249, 157', '6, 95, 58'], base: ['#0f8650', '#075232'], shapes: ['#0d7948', '#d9f99d'], ink: '255 255 255' },
    gold: { accent: '#7a2a00', glow: '122 42 0', nebula: ['250, 199, 72', '122, 42, 0', '214, 139, 10'], base: ['#f3b73a', '#d88a0e'], shapes: ['#f8c95c', '#7a2a00'], ink: '36 20 0' },
    red: { accent: '#ffc6cf', glow: '255 198 207', nebula: ['224, 51, 79', '255, 198, 207', '107, 15, 31'], base: ['#c41f3b', '#650d1d'], shapes: ['#d83350', '#ffc6cf'], ink: '255 255 255' },
    rose: { accent: '#ffe2a6', glow: '255 226 166', nebula: ['240, 98, 168', '255, 226, 166', '143, 21, 84'], base: ['#d13585', '#86134f'], shapes: ['#bf2d78', '#ffe2a6'], ink: '255 255 255' },
    brand: { accent: '#ffe08a', glow: '255 224 138', nebula: ['204, 31, 61', '34, 53, 201', '15, 18, 64'], base: ['#c41f3d', '#2234c4'], shapes: ['#1a1d5c', '#ffe08a'], ink: '255 255 255' },
    silver: { accent: '#2a4bd7', glow: '42 75 215', nebula: ['255, 255, 255', '42, 75, 215', '170, 182, 200'], base: ['#e4e9f0', '#a9b5c6'], shapes: ['#f3f6fa', '#2a4bd7'], ink: '15 23 36' },
    teal: { accent: '#fff1a8', glow: '255 241 168', nebula: ['20, 184, 166', '255, 241, 168', '10, 85, 96'], base: ['#0d837c', '#0a4d58'], shapes: ['#0c7673', '#fff1a8'], ink: '255 255 255' },
    amethyst: { accent: '#ffc8f0', glow: '255 200 240', nebula: ['155, 92, 246', '255, 200, 240', '59, 16, 128'], base: ['#7230d8', '#350f78'], shapes: ['#8746ec', '#ffc8f0'], ink: '255 255 255' },
    black: { accent: '#ffd23f', glow: '255 210 63', nebula: ['39, 39, 42', '255, 210, 63', '5, 5, 5'], base: ['#1c1c20', '#060607'], shapes: ['#2a2a2f', '#ffd23f'], ink: '255 255 255' },
}

export function paletteProperties(key: PaletteKey): Record<StoryPaletteProperty, string> {
    const { accent, glow, nebula, base, shapes, ink } = STORY_PALETTES[key]
    return {
        '--story-accent': accent,
        '--story-glow': `rgb(${glow})`,
        '--story-nebula-1': `rgb(${nebula[0]})`,
        '--story-nebula-2': `rgb(${nebula[1]})`,
        '--story-nebula-3': `rgb(${nebula[2]})`,
        '--story-base-1': base[0],
        '--story-base-2': base[1],
        '--story-shape-1': shapes[0],
        '--story-shape-2': shapes[1],
        '--story-ink': `rgb(${ink})`,
        '--hairline-rgb': ink,
    }
}

export function applyPalette(host: HTMLElement, key: PaletteKey): void {
    for (const [name, value] of Object.entries(paletteProperties(key))) host.style.setProperty(name, value)
}
