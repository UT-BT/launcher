import { formatCapTime, formatCount } from '../storyFormat'

const MAP_PREFIX = /^(CTF-BT-|CTF-)/i

export type MapLabel = { map: string; prefix: string; name: string }

export function bareMapName(map: string): string {
    return map.replace(MAP_PREFIX, '') || map
}

export function mapLabel(map: string): MapLabel {
    const prefix = (MAP_PREFIX.exec(map)?.[0] ?? '').replace(/-$/, '')
    return { map, prefix, name: bareMapName(map) }
}

export function mapInitials(map: string): string {
    const letters = bareMapName(map).replace(/[^A-Za-z0-9]/g, '').slice(0, 2)
    return letters || '?'
}

export function formatGap(seconds: number, unit: string): string {
    return seconds < 60 ? `${seconds.toFixed(3)} ${unit}` : formatCapTime(seconds)
}

export function counted(count: number, one: string, many: string): string {
    return `${formatCount(count)} ${count === 1 ? one : many}`
}
