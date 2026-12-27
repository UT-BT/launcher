import { useCallback, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { RushPlayer } from '@/app/utils/api'
import { PlayerInfo, openPlayer } from '@/app/components/shared/PlayerInfo'
import {
    DataTableCell, DataTableEmpty, DataTableHeaderCell, DataTableHeaderRow, DataTableRow, DataTableShell,
    DataTableSkeletonRow, type ResponsiveColumn,
} from '@/app/components/shared/DataTable'

export interface RushRankedRow extends RushPlayer {
    rank: number
}

export interface RushRankingColumn<Row> extends Omit<ResponsiveColumn<Row>, 'cell' | 'sortKey' | 'hiddenByUser'> {
    width: string
    cell: (row: Row) => ReactNode
}

export interface RushRankingLayout<Row> {
    label: string
    columns: readonly RushRankingColumn<Row>[]
    cardValue: (row: Row) => ReactNode
    cardNote: (row: Row) => ReactNode
}

const SKELETON_CARD = 'h-14 mx-3 my-2 rounded-lg bg-hairline/5 animate-pulse'

function RankLabel({ rank, className }: { rank: number; className?: string }) {
    return (
        <span className={cn('font-mono tabular-nums', rank <= 3 ? 'text-foreground font-bold' : 'text-muted-foreground', className)}>
            #{rank.toLocaleString('en-US')}
        </span>
    )
}

function RankedPlayer({ row, viewerId, size }: { row: RushRankedRow; viewerId: string | null; size: 'sm' | 'md' }) {
    const own = row.user_id === viewerId
    return (
        <PlayerInfo
            userId={row.user_id}
            alias={row.alias}
            title={row.active_title}
            size={size}
            highlight={own}
            showYouBadge={own}
        />
    )
}

interface RushRankingFaceProps<Row> {
    row: Row
    layout: RushRankingLayout<Row>
    viewerId: string | null
}

export function RushRankingFace<Row extends RushRankedRow>({ row, layout, viewerId }: RushRankingFaceProps<Row>) {
    return (
        <div className="flex items-center gap-3">
            <RankLabel rank={row.rank} className="min-w-10 shrink-0 text-right" />
            <div className="min-w-0 flex-1">
                <RankedPlayer row={row} viewerId={viewerId} size="sm" />
            </div>
            <div className="flex flex-col items-end shrink-0 whitespace-nowrap">
                <span className="font-mono tabular-nums font-bold text-foreground">{layout.cardValue(row)}</span>
                <span className="font-mono tabular-nums text-[11px] text-muted-foreground">{layout.cardNote(row)}</span>
            </div>
        </div>
    )
}

interface RushRankingTableProps<Row> {
    layout: RushRankingLayout<Row>
    rows: readonly Row[]
    viewerId: string | null
    loading: boolean
    emptyMessage: string
    placeholderRows: number
    dimmed: boolean
}

export function RushRankingTable<Row extends RushRankedRow>({
    layout, rows, viewerId, loading, emptyMessage, placeholderRows, dimmed,
}: RushRankingTableProps<Row>) {
    const columns: ResponsiveColumn<Row>[] = [
        { id: 'rank', label: 'Rank', tier: 'essential', width: '5rem', required: true, cell: row => <RankLabel rank={row.rank} /> },
        { id: 'player', label: 'Rusher', tier: 'essential', required: true, cell: row => <RankedPlayer row={row} viewerId={viewerId} size="md" /> },
        ...layout.columns,
    ]

    const [visibleIds, setVisibleIds] = useState<Set<string> | null>(null)
    const handleResolve = useCallback((ids: Set<string>) => setVisibleIds(ids), [])
    const visible = columns.filter(column => !visibleIds || visibleIds.has(column.id))

    const placeholder = loading ? (
        Array.from({ length: placeholderRows }, (_, index) => <div key={index} className={SKELETON_CARD} />)
    ) : rows.length === 0 ? (
        <div className="px-4 py-16 text-center text-muted-foreground">{emptyMessage}</div>
    ) : undefined

    return (
        <div aria-busy={loading || dimmed} className={cn('transition-opacity', dimmed && 'opacity-60')}>
            <DataTableShell
                responsive={{
                    columns,
                    onResolve: handleResolve,
                    compactAriaLabel: layout.label,
                    cards: {
                        rows,
                        rowKey: row => row.user_id,
                        face: row => <RushRankingFace row={row} layout={layout} viewerId={viewerId} />,
                        onOpen: row => openPlayer(row.user_id),
                        placeholder,
                    },
                }}
            >
                <DataTableHeaderRow>
                    {visible.map(column => (
                        <DataTableHeaderCell
                            key={column.id}
                            align={column.id === 'player' ? 'left' : 'right'}
                            width={column.width}
                            className="normal-case tracking-normal whitespace-nowrap"
                        >
                            {column.label}
                        </DataTableHeaderCell>
                    ))}
                </DataTableHeaderRow>
                <tbody className="[&>tr]:h-16">
                    {loading ? (
                        Array.from({ length: placeholderRows }, (_, index) => (
                            <DataTableSkeletonRow key={index} columnCount={visible.length} />
                        ))
                    ) : rows.length === 0 ? (
                        <DataTableEmpty colSpan={visible.length} message={emptyMessage} />
                    ) : rows.map(row => (
                        <DataTableRow key={row.user_id}>
                            {visible.map(column => (
                                <DataTableCell key={column.id} align={column.id === 'player' ? 'left' : 'right'}>
                                    {column.cell?.(row)}
                                </DataTableCell>
                            ))}
                        </DataTableRow>
                    ))}
                </tbody>
            </DataTableShell>
        </div>
    )
}
