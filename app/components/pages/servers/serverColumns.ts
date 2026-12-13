import type { ColumnTier } from '@/app/components/shared/DataTable'
import type { ServerColumnId } from '@/app/components/pages/ServerBrowserPage.types'

export interface ServerColumnSpec {
    id: ServerColumnId
    label: string
    header: string
    width?: string
    align: 'left' | 'center' | 'right'
    tier: ColumnTier
    required: boolean
    priority?: number
}

export const MAP_FLOOR_REM = 8

export const ACTIONS_WIDTH_REM = 16

const ALL: ServerColumnSpec[] = [
    { id: 'thumbnail', label: 'Map image', header: '', width: '3.75rem', align: 'center', tier: 'decorative', required: false, priority: 10 },
    { id: 'map', label: 'Map', header: 'Map', align: 'left', tier: 'essential', required: true },
    { id: 'server', label: 'Server', header: 'Server', width: '7.5rem', align: 'left', tier: 'essential', required: true },
    { id: 'player', label: 'Player', header: 'Player', width: '11.5rem', align: 'left', tier: 'essential', required: true },
    { id: 'watching', label: 'Watching', header: 'Watching', width: '5.5rem', align: 'center', tier: 'essential', required: true },
    { id: 'ping', label: 'Ping', header: 'Ping', width: '6rem', align: 'left', tier: 'essential', required: true },
    { id: 'actions', label: 'Actions', header: '', width: `${ACTIONS_WIDTH_REM}rem`, align: 'right', tier: 'essential', required: true },
]

const FAVORITE_ONLY_ACTIONS_WIDTH = '4rem'

export function serverColumnSpecs({ ping, game }: { ping: boolean; game: boolean }): ServerColumnSpec[] {
    return ALL
        .filter(column => ping || column.id !== 'ping')
        .map(column => column.id === 'actions' && !game ? { ...column, width: FAVORITE_ONLY_ACTIONS_WIDTH } : column)
}
