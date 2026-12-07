import type { CSSProperties } from 'react'

export const RISE_ORDER = { label: 0, lede: 1, main: 2, tiles: 4, joke: 8 } as const

export function rise(order: number): { 'data-rise': ''; style: CSSProperties } {
    return { 'data-rise': '', style: { '--rise': order } as CSSProperties }
}
