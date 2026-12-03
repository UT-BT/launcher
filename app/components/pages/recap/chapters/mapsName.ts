const PREFIX = /^(CTF-BT-|CTF-)/i

const DIFFICULTY = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

export function mapPrefix(map: string): string {
    return (map.match(PREFIX)?.[0] ?? '').replace(/-$/, '')
}

export function bareMapName(map: string): string {
    return map.replace(PREFIX, '') || map
}

export function mapInitials(map: string): string {
    return bareMapName(map).replace(/[^A-Za-z0-9]/g, '').slice(0, 2)
}

export function plural(count: string, value: number, noun: string): string {
    return `${count} ${noun}${value === 1 ? '' : 's'}`
}

export function formatDifficulty(value: number): string {
    return DIFFICULTY.format(value)
}
