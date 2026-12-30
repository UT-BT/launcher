import { useCallback, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { RushHolder, RushPlayer } from '@/app/utils/api'
import { PlayerInfo, openPlayer } from '@/app/components/shared/PlayerInfo'
import {
    DataTableCell, DataTableEmpty, DataTableHeaderCell, DataTableHeaderRow, DataTableRow, DataTableShell,
    DataTableSkeletonRow, type ResponsiveColumn,
} from '@/app/components/shared/DataTable'
import { HeldTitles } from './RushMarks'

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
    cardNote?: (row: Row) => ReactNode
    cardRankNote?: (row: Row) => ReactNode
    cardDetail?: (row: Row, own: boolean) => ReactNode
    cardExtra?: (row: Row) => ReactNode
}

const SKELETON_CARD = 'h-14 mx-3 my-2 rounded-lg bg-hairline/5 animate-pulse'

function RankLabel({ rank, className }: { rank: number; className?: string }) {
    return (
        <span className={cn('font-mono tabular-nums', rank <= 3 ? 'text-foreground font-bold' : 'text-muted-foreground', className)}>
            #{rank.toLocaleString('en-US')}
        </span>
    )
}

interface RankedPlayerProps {
    row: RushRankedRow
    viewerId: string | null
    holders: readonly RushHolder[]
    size: 'md' | 'lg'
}

function RankedPlayer({ row, viewerId, holders, size }: RankedPlayerProps) {
    const own = row.user_id === viewerId
    return (
        <span className="flex min-w-0 items-center gap-3">
            <PlayerInfo
                userId={row.user_id}
                alias={row.alias}
                title={row.active_title}
                size={size}
                highlight={own}
                showYouBadge={own}
            />
            <HeldTitles userId={row.user_id} holders={holders} />
        </span>
    )
}

interface RushRankingFaceProps<Row> {
    row: Row
    layout: RushRankingLayout<Row>
    viewerId: string | null
    holders?: readonly RushHolder[]
    prominent?: boolean
}

export function RushRankingFace<Row extends RushRankedRow>({ row, layout, viewerId, holders = [], prominent = false }: RushRankingFaceProps<Row>) {
    const extra = layout.cardExtra?.(row)
    return (
        <div className="flex items-center gap-3">
            <span className="flex min-w-10 shrink-0 flex-col items-center gap-0.5">
                <RankLabel rank={row.rank} className={cn(prominent && 'text-base font-bold text-emerald-300')} />
                {layout.cardRankNote?.(row)}
            </span>
            <div className="min-w-0 flex-1">
                <RankedPlayer row={row} viewerId={viewerId} holders={holders} size={prominent ? 'lg' : 'md'} />
                {layout.cardDetail && <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">{layout.cardDetail(row, prominent)}</p>}
                {extra && <div className="mt-1 leading-4 sm:hidden">{extra}</div>}
            </div>
            <div className="flex flex-col items-end shrink-0 whitespace-nowrap">
                <span className={cn('font-mono tabular-nums font-bold text-foreground', prominent && 'text-lg leading-tight')}>{layout.cardValue(row)}</span>
                {extra && <div className="leading-4 max-sm:hidden">{extra}</div>}
                {layout.cardNote && <span className="font-mono tabular-nums text-[11px] text-muted-foreground">{layout.cardNote(row)}</span>}
            </div>
        </div>
    )
}

interface RushRankingTableProps<Row> {
    layout: RushRankingLayout<Row>
    rows: readonly Row[]
    viewerId: string | null
    holders?: readonly RushHolder[]
    loading: boolean
    emptyMessage: string
    placeholderRows: number
    dimmed: boolean
}

export function RushRankingTable<Row extends RushRankedRow>({
    layout, rows, viewerId, holders = [], loading, emptyMessage, placeholderRows, dimmed,
}: RushRankingTableProps<Row>) {
    const columns: ResponsiveColumn<Row>[] = [
        { id: 'rank', label: 'Rank', tier: 'essential', width: '5rem', required: true, cell: row => <RankLabel rank={row.rank} /> },
        { id: 'player', label: 'Rusher', tier: 'essential', required: true, cell: row => <RankedPlayer row={row} viewerId={viewerId} holders={holders} size="lg" /> },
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
                        face: row => <RushRankingFace row={row} layout={layout} viewerId={viewerId} holders={holders} />,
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
                <tbody className="[&>tr]:h-18">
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
