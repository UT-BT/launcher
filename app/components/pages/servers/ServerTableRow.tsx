import type { ReactNode, Ref } from 'react'
import { cn } from '@/lib/utils'
import { DataTableCell, DataTableRow } from '@/app/components/shared/DataTable'
import type { Server, ServerRow, SyncedGroup } from '@/app/utils/server-utils'
import type { ServerColumnId } from '@/app/components/pages/ServerBrowserPage.types'

export const GROUP_EDGE = 'border-l-2 border-accent-500/40'

export const serverRowKey = (row: ServerRow): string =>
    row.kind === 'section' ? `section-${row.section}` : row.kind === 'group' ? `group-${row.group.id}` : row.server.id

type SectionRow = Extract<ServerRow, { kind: 'section' }>

export interface ServerRowCells {
    section: (id: ServerColumnId, row: SectionRow) => ReactNode
    group: (id: ServerColumnId, group: SyncedGroup) => ReactNode
    server: (id: ServerColumnId, server: Server) => ReactNode
    cellRef?: (id: ServerColumnId, server: Server) => Ref<HTMLTableCellElement> | undefined
}

interface TableColumn {
    id: ServerColumnId
    align: 'left' | 'center' | 'right'
}

const GROUP_COUNT_COLUMNS: readonly ServerColumnId[] = ['server', 'player']

export function ServerTableRow({ row, columns, cells }: { row: ServerRow; columns: readonly TableColumn[]; cells: ServerRowCells }) {
    if (row.kind === 'section') {
        return (
            <DataTableRow className="hover:bg-transparent">
                {columns.map(column => (
                    <DataTableCell key={column.id} align={column.align} className="pt-4 pb-1.5 overflow-visible whitespace-nowrap">
                        {cells.section(column.id, row)}
                    </DataTableCell>
                ))}
            </DataTableRow>
        )
    }
    if (row.kind === 'group') {
        return (
            <DataTableRow className="bg-accent-500/[0.06] hover:bg-accent-500/[0.08]" data-sync-group={row.group.id}>
                {columns.map((column, index) => (
                    <DataTableCell
                        key={column.id}
                        align={column.align}
                        className={cn('py-1.5', index === 0 && GROUP_EDGE, GROUP_COUNT_COLUMNS.includes(column.id) && 'overflow-visible whitespace-nowrap')}
                    >
                        {cells.group(column.id, row.group)}
                    </DataTableCell>
                ))}
            </DataTableRow>
        )
    }
    const member = row.groupId !== null
    return (
        <DataTableRow
            className={cn(member && 'bg-accent-500/[0.03]')}
            data-server-row={row.server.id}
            data-sync-member={member ? '' : undefined}
        >
            {columns.map((column, index) => (
                <DataTableCell
                    key={column.id}
                    ref={cells.cellRef?.(column.id, row.server)}
                    align={column.align}
                    className={cn('py-1', member && index === 0 && GROUP_EDGE)}
                >
                    {cells.server(column.id, row.server)}
                </DataTableCell>
            ))}
        </DataTableRow>
    )
}
