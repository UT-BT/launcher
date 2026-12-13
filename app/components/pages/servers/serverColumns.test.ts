import { describe, expect, it } from 'vitest'
import { resolveTableLayout, type ResponsiveColumn } from '@/app/components/shared/DataTable'
import { MAP_FLOOR_REM, serverColumnSpecs } from './serverColumns'

const SIDEBAR_EXPANDED_PX = 256
const CONTENT_PADDING_PX = 64
const MAIN_RIGHT_PADDING_PX = 4
const TABLE_BORDER_PX = 2
const SCROLLBAR_GUTTER_REM = 1

const tableRem = (windowPx: number) => (windowPx - SIDEBAR_EXPANDED_PX - CONTENT_PADDING_PX - MAIN_RIGHT_PADDING_PX - TABLE_BORDER_PX) / 16 - SCROLLBAR_GUTTER_REM

const layoutAt = (windowPx: number, caps: { ping: boolean; game: boolean }) => {
    const columns: ResponsiveColumn[] = serverColumnSpecs(caps)
    return resolveTableLayout(columns, tableRem(windowPx), { touch: false, cards: true, nameFloorRem: MAP_FLOOR_REM })
}

describe('the server table columns', () => {
    it.each([1280, 1920])('show every column of the desktop app at %i px wide with the sidebar expanded', windowPx => {
        const layout = layoutAt(windowPx, { ping: true, game: true })
        expect(layout.table).toBe(true)
        expect([...layout.visibleIds].sort()).toEqual(['actions', 'map', 'ping', 'player', 'server', 'thumbnail', 'watching'])
    })

    it('keep the web table whole at 1280 px too, without ping and with only the star', () => {
        const layout = layoutAt(1280, { ping: false, game: false })
        expect(layout.table).toBe(true)
        expect([...layout.visibleIds].sort()).toEqual(['actions', 'map', 'player', 'server', 'thumbnail', 'watching'])
    })
})
